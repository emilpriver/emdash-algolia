import type { CollectionSchemaInfo, PluginContext, PluginHooks } from "emdash";

import { createAlgoliaClient, type AlgoliaClient, type FetchLike } from "./algolia.js";
import { REINDEX_PAGE_SIZE, REINDEX_STATE_KEY, SYNC_TIMEOUT_MS } from "./constants.js";
import { AlgoliaRequestError } from "./errors.js";
import { readIndexQueue, sendIndexMessage } from "./queue.js";
import { buildRecord, entryFromContent, fieldsFor, type AlgoliaRecord } from "./record.js";
import {
  configFromSettings,
  normalizeIndexRows,
  readSettings,
  type AlgoliaConfig,
} from "./settings.js";
import { isObjectId, isRecord } from "./values.js";

interface ReindexState {
  collection: string;
  cursor: string | null;
}

export interface ReindexStepResult {
  indexed: number;
  failed: number;
  done: boolean;
  collection: string | null;
}

async function openClient(
  ctx: PluginContext,
  collection?: string,
): Promise<{ config: AlgoliaConfig; client: AlgoliaClient } | null> {
  try {
    if (collection) {
      const indexes = normalizeIndexRows(await ctx.settings.get("indexes"));
      const mapped = indexes.some((row) => row.collection === collection && row.enabled);
      if (!mapped) return null;
    }
    const config = configFromSettings(await readSettings(ctx.settings));
    if (!config) {
      ctx.log.warn("Algolia is not configured");
      return null;
    }
    if (!ctx.http) {
      ctx.log.warn("Algolia network access is unavailable");
      return null;
    }
    return {
      config,
      client: createAlgoliaClient(config.appId, config.writeApiKey, (url, init) => ctx.http!.fetch(url, init)),
    };
  } catch (error) {
    ctx.log.warn("Algolia settings could not be read", { error: errorName(error) });
    return null;
  }
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "Error";
}

async function publicUrl(ctx: PluginContext, collection: string, id: string): Promise<string | null> {
  if (!ctx.content?.getPublicUrl) return null;
  return ctx.content.getPublicUrl(collection, id);
}

async function schemaFor(ctx: PluginContext, collection: string): Promise<CollectionSchemaInfo | null> {
  if (!ctx.schema) return null;
  return ctx.schema.getCollection(collection);
}

async function entryRecord(
  ctx: PluginContext,
  collection: string,
  content: {
    id?: unknown;
    slug?: unknown;
    locale?: unknown;
    updatedAt?: unknown;
    data?: unknown;
  },
): Promise<AlgoliaRecord | null> {
  const entry = entryFromContent(content);
  if (!entry) {
    ctx.log.warn("Algolia skipped an entry without a usable id", { collection });
    return null;
  }
  return buildRecord(
    entry,
    collection,
    await publicUrl(ctx, collection, entry.id),
    fieldsFor(await schemaFor(ctx, collection)),
    ctx.site?.url ?? null,
  );
}

async function saveEntry(
  ctx: PluginContext,
  client: AlgoliaClient,
  indexName: string,
  collection: string,
  content: {
    id?: unknown;
    slug?: unknown;
    locale?: unknown;
    updatedAt?: unknown;
    data?: unknown;
  },
): Promise<void> {
  const record = await entryRecord(ctx, collection, content);
  if (!record) return;
  await client.saveObject(indexName, record);
}

async function upsert(ctx: PluginContext, collection: string, content: Record<string, unknown>): Promise<void> {
  const opened = await openClient(ctx, collection);
  if (!opened) return;
  const indexName = opened.config.indexes.find((row) => row.collection === collection && row.enabled)
    ?.indexName;
  if (!indexName) return;
  try {
    await saveEntry(ctx, opened.client, indexName, collection, content);
  } catch (error) {
    ctx.log.warn("Algolia index update failed", {
      collection,
      status: error instanceof Error && "status" in error ? error.status : undefined,
      error: errorName(error),
    });
  }
}

async function remove(ctx: PluginContext, collection: string, id: string): Promise<void> {
  const opened = await openClient(ctx, collection);
  if (!opened) return;
  const indexName = opened.config.indexes.find((row) => row.collection === collection && row.enabled)
    ?.indexName;
  if (!indexName) return;
  try {
    await opened.client.deleteObject(indexName, id);
  } catch (error) {
    ctx.log.warn("Algolia index delete failed", {
      collection,
      status: error instanceof Error && "status" in error ? error.status : undefined,
      error: errorName(error),
    });
  }
}

function idOf(content: Record<string, unknown>): string | null {
  return typeof content.id === "string" ? content.id : null;
}

function publishedContent(content: Record<string, unknown>): Record<string, unknown> | null {
  if (content.status !== "published") return null;
  return content;
}

function savedContentForIndex(content: Record<string, unknown>): Record<string, unknown> | null {
  const published = publishedContent(content);
  if (!published || isRecord(content.liveData)) return null;
  return published;
}

async function handOff(
  ctx: PluginContext,
  collection: string,
  ids: string[],
  runId: string | null,
  chunkId: string,
): Promise<boolean> {
  if (!(await readIndexQueue())) return false;
  if (!ids.every((id) => isObjectId(id))) return false;
  const indexes = normalizeIndexRows(await ctx.settings.get("indexes"));
  if (!indexes.some((row) => row.collection === collection && row.enabled)) return false;
  try {
    return (await sendIndexMessage({ collection, ids, runId, chunkId })) === "sent";
  } catch (error) {
    ctx.log.warn("Algolia queue send failed", { error: errorName(error) });
    return false;
  }
}

async function publishOrQueue(
  ctx: PluginContext,
  collection: string,
  content: Record<string, unknown>,
): Promise<void> {
  const id = idOf(content);
  if (id && (await handOff(ctx, collection, [id], null, id))) return;
  await upsert(ctx, collection, content);
}

async function removeOrQueue(ctx: PluginContext, collection: string, id: string): Promise<void> {
  if (await handOff(ctx, collection, [id], null, id)) return;
  await remove(ctx, collection, id);
}

export function createHooks(): PluginHooks {
  return {
    "content:afterPublish": {
      timeout: SYNC_TIMEOUT_MS,
      handler: async (event, ctx) => {
        const content = publishedContent(event.content);
        if (!content) return;
        await publishOrQueue(ctx, event.collection, content);
      },
    },
    "content:afterSave": {
      timeout: SYNC_TIMEOUT_MS,
      handler: async (event, ctx) => {
        const content = savedContentForIndex(event.content);
        if (!content) return;
        await publishOrQueue(ctx, event.collection, content);
      },
    },
    "content:afterUnpublish": {
      timeout: SYNC_TIMEOUT_MS,
      handler: async (event, ctx) => {
        const id = idOf(event.content);
        if (!id) return;
        await removeOrQueue(ctx, event.collection, id);
      },
    },
    "content:afterDelete": {
      timeout: SYNC_TIMEOUT_MS,
      handler: (event, ctx) => removeOrQueue(ctx, event.collection, event.id),
    },
  };
}

export async function reconcileIds(
  ctx: PluginContext,
  collection: string,
  ids: string[],
): Promise<{ indexed: number; failed: number }> {
  const opened = await openClient(ctx, collection);
  if (!opened || !ctx.content) throw new Error("Algolia reconcile is not configured");
  const indexName = opened.config.indexes.find((row) => row.collection === collection && row.enabled)?.indexName;
  if (!indexName) throw new Error("Algolia reconcile is not configured");
  const records: AlgoliaRecord[] = [];
  const deletions: string[] = [];
  let failed = 0;
  for (const id of ids) {
    const item = await ctx.content.get(collection, id);
    if (!item || item.status !== "published") {
      deletions.push(id);
      continue;
    }
    const record = await entryRecord(ctx, collection, item);
    if (!record) failed += 1;
    else records.push(record);
  }
  if (records.length > 0) await opened.client.saveObjects(indexName, records);
  for (const id of deletions) {
    try {
      await opened.client.deleteObject(indexName, id);
    } catch (error) {
      if (error instanceof AlgoliaRequestError && error.status === 404) continue;
      throw error;
    }
  }
  return { indexed: records.length + deletions.length, failed };
}

function readState(value: unknown): ReindexState | null {
  if (!isRecord(value) || typeof value.collection !== "string") return null;
  return {
    collection: value.collection,
    cursor: typeof value.cursor === "string" ? value.cursor : null,
  };
}

export type PageProgress = { collection: string; cursor: string | null } | null;

export type PageStep =
  | { kind: "blocked"; clearState: boolean }
  | { kind: "list-error"; collection: string }
  | {
      kind: "page";
      indexed: number;
      failed: number;
      collection: string;
      next: { collection: string; cursor: string | null } | null;
      cursorMissing: boolean;
    };

export async function indexNextPage(ctx: PluginContext, progress: PageProgress): Promise<PageStep> {
  const opened = await openClient(ctx);
  if (!opened || !ctx.content) return { kind: "blocked", clearState: false };
  const targets = opened.config.indexes.filter((row) => row.enabled);
  if (targets.length === 0) return { kind: "blocked", clearState: true };

  let index = 0;
  if (progress?.collection) {
    index = targets.findIndex((row) => row.collection === progress.collection);
    if (index < 0) index = 0;
  }
  const target = targets[index]!;
  const cursor = progress?.collection === target.collection ? progress.cursor ?? undefined : undefined;

  let page;
  try {
    page = await ctx.content.list(target.collection, {
      where: { status: "published" },
      limit: REINDEX_PAGE_SIZE,
      cursor,
    });
  } catch (error) {
    ctx.log.warn("Algolia reindex could not read entries", {
      collection: target.collection,
      error: errorName(error),
    });
    return { kind: "list-error", collection: target.collection };
  }

  const records: AlgoliaRecord[] = [];
  let failed = 0;
  for (const item of page.items) {
    if (item.status !== "published") continue;
    try {
      const record = await entryRecord(ctx, target.collection, item);
      if (record) records.push(record);
    } catch (error) {
      failed += 1;
      ctx.log.warn("Algolia reindex failed for an entry", {
        collection: target.collection,
        error: errorName(error),
      });
    }
  }

  let indexed = 0;
  if (records.length > 0) {
    try {
      await opened.client.saveObjects(target.indexName, records);
      indexed = records.length;
    } catch (error) {
      ctx.log.warn("Algolia reindex batch failed", {
        collection: target.collection,
        error: errorName(error),
      });
      for (const record of records) {
        try {
          await opened.client.saveObject(target.indexName, record);
          indexed += 1;
        } catch (itemError) {
          failed += 1;
          ctx.log.warn("Algolia reindex failed for an entry", {
            collection: target.collection,
            error: errorName(itemError),
          });
        }
      }
    }
  }

  if (page.hasMore) {
    if (!page.cursor) {
      ctx.log.warn("Algolia reindex stopped because the next page had no cursor", {
        collection: target.collection,
      });
      return {
        kind: "page",
        indexed,
        failed,
        collection: target.collection,
        next: null,
        cursorMissing: true,
      };
    }
    return {
      kind: "page",
      indexed,
      failed,
      collection: target.collection,
      next: { collection: target.collection, cursor: page.cursor },
      cursorMissing: false,
    };
  }

  const next = targets[index + 1];
  return {
    kind: "page",
    indexed,
    failed,
    collection: target.collection,
    next: next ? { collection: next.collection, cursor: null } : null,
    cursorMissing: false,
  };
}

export async function listPublishedIds(
  ctx: PluginContext,
  progress: PageProgress,
): Promise<
  | { kind: "blocked"; clearState: boolean }
  | { kind: "list-error"; collection: string }
  | {
      kind: "page";
      ids: string[];
      collection: string;
      next: { collection: string; cursor: string | null } | null;
      cursorMissing: boolean;
    }
> {
  const opened = await openClient(ctx);
  if (!opened || !ctx.content) return { kind: "blocked", clearState: false };
  const targets = opened.config.indexes.filter((row) => row.enabled);
  if (targets.length === 0) return { kind: "blocked", clearState: true };
  let index = 0;
  if (progress?.collection) {
    index = targets.findIndex((row) => row.collection === progress.collection);
    if (index < 0) index = 0;
  }
  const target = targets[index]!;
  const cursor = progress?.collection === target.collection ? progress.cursor ?? undefined : undefined;
  let page;
  try {
    page = await ctx.content.list(target.collection, {
      where: { status: "published" },
      limit: REINDEX_PAGE_SIZE,
      cursor,
    });
  } catch (error) {
    ctx.log.warn("Algolia reindex could not read entries", {
      collection: target.collection,
      error: errorName(error),
    });
    return { kind: "list-error", collection: target.collection };
  }
  const ids: string[] = [];
  for (const item of page.items) {
    if (item.status !== "published" || !isObjectId(item.id)) continue;
    ids.push(item.id);
  }
  if (page.hasMore) {
    if (!page.cursor) {
      ctx.log.warn("Algolia reindex stopped because the next page had no cursor", {
        collection: target.collection,
      });
      return { kind: "page", ids, collection: target.collection, next: null, cursorMissing: true };
    }
    return {
      kind: "page",
      ids,
      collection: target.collection,
      next: { collection: target.collection, cursor: page.cursor },
      cursorMissing: false,
    };
  }
  const nextTarget = targets[index + 1];
  return {
    kind: "page",
    ids,
    collection: target.collection,
    next: nextTarget ? { collection: nextTarget.collection, cursor: null } : null,
    cursorMissing: false,
  };
}

export async function reindexStep(ctx: PluginContext): Promise<ReindexStepResult> {
  const state = readState(await ctx.kv.get(REINDEX_STATE_KEY));
  const step = await indexNextPage(ctx, state);
  if (step.kind === "blocked") {
    if (step.clearState) await ctx.kv.delete(REINDEX_STATE_KEY);
    return { indexed: 0, failed: 0, done: true, collection: null };
  }
  if (step.kind === "list-error") {
    return { indexed: 0, failed: 0, done: true, collection: step.collection };
  }
  if (step.next) await ctx.kv.set(REINDEX_STATE_KEY, step.next);
  else await ctx.kv.delete(REINDEX_STATE_KEY);
  return {
    indexed: step.indexed,
    failed: step.failed,
    done: step.next === null,
    collection: step.collection,
  };
}

export function fetchFromContext(ctx: PluginContext): FetchLike | null {
  if (!ctx.http) return null;
  return (url, init) => ctx.http!.fetch(url, init);
}
