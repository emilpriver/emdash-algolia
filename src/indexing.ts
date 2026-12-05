import type { CollectionSchemaInfo, PluginContext, PluginHooks } from "emdash";

import { createAlgoliaClient, type AlgoliaClient, type FetchLike } from "./algolia.js";
import { REINDEX_PAGE_SIZE, REINDEX_STATE_KEY, SYNC_TIMEOUT_MS } from "./constants.js";
import { buildRecord, entryFromContent, fieldsFor } from "./record.js";
import {
  configFromSettings,
  normalizeIndexRows,
  readSettings,
  type AlgoliaConfig,
} from "./settings.js";
import { isRecord } from "./values.js";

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
  const entry = entryFromContent(content);
  if (!entry) {
    ctx.log.warn("Algolia skipped an entry without a usable id", { collection });
    return;
  }
  const record = buildRecord(
    entry,
    collection,
    await publicUrl(ctx, collection, entry.id),
    fieldsFor(await schemaFor(ctx, collection)),
  );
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

export function createHooks(): PluginHooks {
  return {
    "content:afterPublish": {
      timeout: SYNC_TIMEOUT_MS,
      handler: async (event, ctx) => {
        const content = publishedContent(event.content);
        if (!content) return;
        await upsert(ctx, event.collection, content);
      },
    },
    "content:afterSave": {
      timeout: SYNC_TIMEOUT_MS,
      handler: async (event, ctx) => {
        const content = savedContentForIndex(event.content);
        if (!content) return;
        await upsert(ctx, event.collection, content);
      },
    },
    "content:afterUnpublish": {
      timeout: SYNC_TIMEOUT_MS,
      handler: async (event, ctx) => {
        const id = idOf(event.content);
        if (!id) return;
        await remove(ctx, event.collection, id);
      },
    },
    "content:afterDelete": {
      timeout: SYNC_TIMEOUT_MS,
      handler: (event, ctx) => remove(ctx, event.collection, event.id),
    },
  };
}

function readState(value: unknown): ReindexState | null {
  if (!isRecord(value) || typeof value.collection !== "string") return null;
  return {
    collection: value.collection,
    cursor: typeof value.cursor === "string" ? value.cursor : null,
  };
}

export async function reindexStep(ctx: PluginContext): Promise<ReindexStepResult> {
  const opened = await openClient(ctx);
  if (!opened || !ctx.content) {
    return { indexed: 0, failed: 0, done: true, collection: null };
  }
  const targets = opened.config.indexes.filter((row) => row.enabled);
  if (targets.length === 0) {
    await ctx.kv.delete(REINDEX_STATE_KEY);
    return { indexed: 0, failed: 0, done: true, collection: null };
  }

  const state = readState(await ctx.kv.get(REINDEX_STATE_KEY));
  let index = state ? targets.findIndex((row) => row.collection === state.collection) : 0;
  if (index < 0) index = 0;
  const target = targets[index]!;
  const cursor = state?.collection === target.collection ? state.cursor ?? undefined : undefined;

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
    return { indexed: 0, failed: 0, done: true, collection: target.collection };
  }

  let indexed = 0;
  let failed = 0;
  for (const item of page.items) {
    if (item.status !== "published") continue;
    try {
      await saveEntry(ctx, opened.client, target.indexName, target.collection, item);
      indexed += 1;
    } catch (error) {
      failed += 1;
      ctx.log.warn("Algolia reindex failed for an entry", {
        collection: target.collection,
        error: errorName(error),
      });
    }
  }

  if (page.hasMore) {
    if (!page.cursor) {
      ctx.log.warn("Algolia reindex stopped because the next page had no cursor", {
        collection: target.collection,
      });
      await ctx.kv.delete(REINDEX_STATE_KEY);
      return { indexed, failed, done: true, collection: target.collection };
    }
    await ctx.kv.set(REINDEX_STATE_KEY, { collection: target.collection, cursor: page.cursor });
    return { indexed, failed, done: false, collection: target.collection };
  }

  const next = targets[index + 1];
  if (next) {
    await ctx.kv.set(REINDEX_STATE_KEY, { collection: next.collection, cursor: null });
    return { indexed, failed, done: false, collection: target.collection };
  }
  await ctx.kv.delete(REINDEX_STATE_KEY);
  return { indexed, failed, done: true, collection: target.collection };
}

export function fetchFromContext(ctx: PluginContext): FetchLike | null {
  if (!ctx.http) return null;
  return (url, init) => ctx.http!.fetch(url, init);
}
