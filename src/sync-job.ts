import type { PluginContext, RouteContext } from "emdash";

import {
  SYNC_BUDGET_MS,
  SYNC_CONTINUE_A,
  SYNC_CONTINUE_B,
  SYNC_HISTORY_KEY,
  SYNC_HISTORY_LIMIT,
  SYNC_LOCK_KEY,
  SYNC_LOCK_MS,
  SYNC_MAX_PAGES,
  SYNC_START_BUDGET_MS,
  SYNC_STATE_KEY,
  SYNC_TASK,
} from "./constants.js";
import { indexNextPage } from "./indexing.js";
import { normalizeIndexRows, readSettings, snapshotFromSettings } from "./settings.js";
import type { SyncIndex, SyncRun, SyncStatus } from "./sync-types.js";
import { isRecord } from "./values.js";

const CONTINUE_NAMES = new Set([SYNC_TASK, SYNC_CONTINUE_A, SYNC_CONTINUE_B]);

interface StoredSync {
  id: string;
  status: Exclude<SyncStatus["status"], "idle">;
  collection: string | null;
  cursor: string | null;
  indexed: number;
  failed: number;
  message: string | null;
  startedAt: string;
  updatedAt: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  return (globalThis as { crypto: { randomUUID: () => string } }).crypto.randomUUID();
}

function storedFrom(value: unknown): StoredSync | null {
  if (!isRecord(value)) return null;
  if (
    value.status !== "running" &&
    value.status !== "done" &&
    value.status !== "failed" &&
    value.status !== "cancelled"
  ) {
    return null;
  }
  if (typeof value.indexed !== "number" || typeof value.failed !== "number") return null;
  if (!Number.isFinite(value.indexed) || !Number.isFinite(value.failed)) return null;
  const updatedAt = typeof value.updatedAt === "string" ? value.updatedAt : nowIso();
  return {
    id: typeof value.id === "string" && value.id ? value.id : "legacy",
    status: value.status,
    collection: typeof value.collection === "string" ? value.collection : null,
    cursor: typeof value.cursor === "string" ? value.cursor : null,
    indexed: value.indexed,
    failed: value.failed,
    message: typeof value.message === "string" ? value.message : null,
    startedAt: typeof value.startedAt === "string" ? value.startedAt : updatedAt,
    updatedAt,
  };
}

function toRun(job: StoredSync): SyncRun {
  return {
    id: job.id,
    status: job.status,
    collection: job.collection,
    indexed: job.indexed,
    failed: job.failed,
    message: job.message,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
  };
}

function runFrom(value: unknown): SyncRun | null {
  if (!isRecord(value)) return null;
  if (
    value.status !== "running" &&
    value.status !== "done" &&
    value.status !== "failed" &&
    value.status !== "cancelled"
  ) {
    return null;
  }
  if (typeof value.id !== "string" || !value.id) return null;
  if (typeof value.indexed !== "number" || typeof value.failed !== "number") return null;
  if (!Number.isFinite(value.indexed) || !Number.isFinite(value.failed)) return null;
  const updatedAt = typeof value.updatedAt === "string" ? value.updatedAt : nowIso();
  return {
    id: value.id,
    status: value.status,
    collection: typeof value.collection === "string" ? value.collection : null,
    indexed: value.indexed,
    failed: value.failed,
    message: typeof value.message === "string" ? value.message : null,
    startedAt: typeof value.startedAt === "string" ? value.startedAt : updatedAt,
    updatedAt,
  };
}

function toStatus(job: StoredSync | null, runs: SyncRun[], indexes: SyncIndex[]): SyncStatus {
  if (!job) {
    return {
      status: "idle",
      id: null,
      collection: null,
      indexed: 0,
      failed: 0,
      message: null,
      startedAt: null,
      updatedAt: null,
      runs,
      indexes,
    };
  }
  return {
    status: job.status,
    id: job.id,
    collection: job.collection,
    indexed: job.indexed,
    failed: job.failed,
    message: job.message,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    runs,
    indexes,
  };
}

async function readJob(ctx: PluginContext): Promise<StoredSync | null> {
  return storedFrom(await ctx.kv.get(SYNC_STATE_KEY));
}

async function readHistory(ctx: PluginContext): Promise<SyncRun[]> {
  const value = await ctx.kv.get(SYNC_HISTORY_KEY);
  if (!Array.isArray(value)) return [];
  const runs: SyncRun[] = [];
  for (const item of value) {
    const run = runFrom(item);
    if (run) runs.push(run);
    if (runs.length >= SYNC_HISTORY_LIMIT) break;
  }
  return runs;
}

async function writeJob(ctx: PluginContext, job: StoredSync): Promise<void> {
  await ctx.kv.set(SYNC_STATE_KEY, job);
  const run = toRun(job);
  const history = await readHistory(ctx);
  const runs = [run, ...history.filter((item) => item.id !== run.id)].slice(0, SYNC_HISTORY_LIMIT);
  await ctx.kv.set(SYNC_HISTORY_KEY, runs);
}

async function enabledIndexes(ctx: PluginContext): Promise<SyncIndex[]> {
  const rows = normalizeIndexRows(await ctx.settings.get("indexes"));
  return rows
    .filter((row) => row.enabled)
    .map((row) => ({ collection: row.collection, indexName: row.indexName }));
}

async function loadOverview(ctx: PluginContext): Promise<SyncStatus> {
  const job = await readJob(ctx);
  const history = await readHistory(ctx);
  const runs = job ? [toRun(job), ...history.filter((item) => item.id !== job.id)].slice(0, SYNC_HISTORY_LIMIT) : history;
  return toStatus(job, runs, await enabledIndexes(ctx));
}

function freshJob(status: StoredSync["status"], message: string): StoredSync {
  const at = nowIso();
  return {
    id: newId(),
    status,
    collection: null,
    cursor: null,
    indexed: 0,
    failed: 0,
    message,
    startedAt: at,
    updatedAt: at,
  };
}

async function refuseReason(ctx: PluginContext): Promise<string | null> {
  const snapshot = snapshotFromSettings(await readSettings(ctx.settings));
  if (!snapshot.appId) return "Save an Application ID before syncing.";
  if (!snapshot.writeKeySet) return "Save a write key before syncing.";
  if (!snapshot.indexes.some((row) => row.enabled)) {
    return "Turn on Sync for a collection and save before syncing.";
  }
  return null;
}

async function claim(ctx: PluginContext): Promise<boolean> {
  const current = await ctx.kv.getVersioned<{ at?: unknown }>(SYNC_LOCK_KEY);
  if (current && typeof current.value.at === "number" && Date.now() - current.value.at < SYNC_LOCK_MS) {
    return false;
  }
  const result = await ctx.kv.compareAndSet(SYNC_LOCK_KEY, current?.revision ?? null, { at: Date.now() });
  return result.applied;
}

async function release(ctx: PluginContext): Promise<void> {
  await ctx.kv.delete(SYNC_LOCK_KEY);
}

async function disarm(ctx: PluginContext): Promise<void> {
  if (!ctx.cron) return;
  await ctx.cron.cancel(SYNC_TASK);
  await ctx.cron.cancel(SYNC_CONTINUE_A);
  await ctx.cron.cancel(SYNC_CONTINUE_B);
}

async function arm(ctx: PluginContext, fromTask: string | null): Promise<boolean> {
  if (!ctx.cron) {
    ctx.log.warn("Algolia sync could not schedule the next batch");
    return false;
  }
  await ctx.cron.schedule(SYNC_TASK, { schedule: "* * * * *" });
  const nextName = fromTask === SYNC_CONTINUE_A ? SYNC_CONTINUE_B : SYNC_CONTINUE_A;
  await ctx.cron.schedule(nextName, { schedule: new Date(Date.now() + 2_000).toISOString() });
  return true;
}

function finishMessage(job: StoredSync, complete: boolean): string {
  const failed = job.failed > 0 ? ` ${job.failed} failed.` : "";
  return complete
    ? `Indexed ${job.indexed} published entries.${failed} Sync is complete.`
    : `Syncing ${job.collection ?? "entries"}. Indexed ${job.indexed}.${failed}`;
}

export async function runSyncBudget(
  ctx: PluginContext,
  budgetMs: number,
  fromTask: string | null,
): Promise<void> {
  const existing = await readJob(ctx);
  if (!existing || existing.status !== "running") {
    await disarm(ctx);
    return;
  }
  if (!(await claim(ctx))) return;
  let job = existing;
  try {
    const deadline = Date.now() + budgetMs;
    let pages = 0;
    while (Date.now() < deadline && pages < SYNC_MAX_PAGES) {
      const latest = await readJob(ctx);
      if (!latest || latest.status !== "running") return;
      job = latest;
      pages += 1;
      const step = await indexNextPage(
        ctx,
        job.collection ? { collection: job.collection, cursor: job.cursor } : null,
      );
      if (step.kind === "blocked") {
        job = {
          ...job,
          status: "failed",
          message: step.clearState
            ? "Turn on Sync for a collection and save before syncing."
            : "Save an Application ID and a write key before syncing.",
          updatedAt: nowIso(),
        };
        await writeJob(ctx, job);
        await disarm(ctx);
        return;
      }
      if (step.kind === "list-error") {
        job = {
          ...job,
          status: "failed",
          message: "Sync stopped because entries could not be read.",
          updatedAt: nowIso(),
        };
        await writeJob(ctx, job);
        await disarm(ctx);
        return;
      }
      job = {
        ...job,
        collection: step.next?.collection ?? step.collection,
        cursor: step.next?.cursor ?? null,
        indexed: job.indexed + step.indexed,
        failed: job.failed + step.failed,
        updatedAt: nowIso(),
      };
      if (!step.next) {
        job = {
          ...job,
          status: step.cursorMissing ? "failed" : "done",
          message: step.cursorMissing
            ? "Sync stopped because the next page had no cursor."
            : finishMessage(job, true),
        };
        await writeJob(ctx, job);
        await disarm(ctx);
        return;
      }
      job = { ...job, status: "running", message: finishMessage(job, false) };
      await writeJob(ctx, job);
    }
    const scheduled = await arm(ctx, fromTask);
    if (!scheduled) {
      job = {
        ...job,
        message: "Sync paused because background tasks are unavailable. Start sync again to continue.",
        updatedAt: nowIso(),
      };
      await writeJob(ctx, job);
    }
  } finally {
    await release(ctx);
  }
}

export async function startSync(ctx: PluginContext): Promise<SyncStatus> {
  const existing = await readJob(ctx);
  if (existing?.status === "running") {
    await runSyncBudget(ctx, SYNC_START_BUDGET_MS, null);
    return loadOverview(ctx);
  }
  const reason = await refuseReason(ctx);
  if (reason) {
    await writeJob(ctx, freshJob("failed", reason));
    return loadOverview(ctx);
  }
  await writeJob(ctx, freshJob("running", "Sync is running."));
  await runSyncBudget(ctx, SYNC_START_BUDGET_MS, null);
  return loadOverview(ctx);
}

export async function stopSync(ctx: PluginContext): Promise<SyncStatus> {
  const existing = await readJob(ctx);
  await disarm(ctx);
  if (!existing || existing.status !== "running") return loadOverview(ctx);
  const stopped: StoredSync = {
    ...existing,
    status: "cancelled",
    message: "Sync stopped.",
    updatedAt: nowIso(),
  };
  await writeJob(ctx, stopped);
  return loadOverview(ctx);
}

export async function continueSync(name: string, ctx: PluginContext): Promise<void> {
  if (!CONTINUE_NAMES.has(name)) return;
  await runSyncBudget(ctx, SYNC_BUDGET_MS, name);
}

export async function handleSyncStatus(ctx: RouteContext): Promise<SyncStatus> {
  return loadOverview(ctx);
}

export async function handleSyncStart(ctx: RouteContext): Promise<SyncStatus> {
  return startSync(ctx);
}

export async function handleSyncStop(ctx: RouteContext): Promise<SyncStatus> {
  return stopSync(ctx);
}
