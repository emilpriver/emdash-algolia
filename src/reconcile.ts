import type { RouteContext } from "emdash";

import { reconcileIds } from "./indexing.js";
import type { IndexMessage } from "./queue.js";
import { accountChunk, syncRunActive } from "./sync-job.js";
import { isCollectionSlug, isObjectId, isRecord } from "./values.js";

function messageFrom(input: unknown): IndexMessage | null {
  if (!isRecord(input)) return null;
  if (typeof input.collection !== "string" || !isCollectionSlug(input.collection)) return null;
  if (!Array.isArray(input.ids) || input.ids.length === 0 || input.ids.length > 100) return null;
  if (!input.ids.every((id) => typeof id === "string" && isObjectId(id))) return null;
  if (!(input.runId === null || (typeof input.runId === "string" && input.runId.length > 0))) return null;
  if (typeof input.chunkId !== "string" || input.chunkId.length === 0 || input.chunkId.length > 300) return null;
  return {
    collection: input.collection,
    ids: input.ids,
    runId: input.runId,
    chunkId: input.chunkId,
  };
}

export async function handleReconcile(ctx: RouteContext): Promise<{ indexed: number; failed: number }> {
  const message = messageFrom(ctx.input);
  if (!message) return { indexed: 0, failed: 0 };
  if (message.runId && !(await syncRunActive(ctx, message.runId))) return { indexed: 0, failed: 0 };
  const finalAttempt = ctx.request.headers.get("x-emdash-algolia-final") === "1";
  try {
    const counts = await reconcileIds(ctx, message.collection, message.ids);
    if (message.runId) await accountChunk(ctx, message.runId, message.chunkId, counts.indexed, counts.failed);
    return counts;
  } catch (error) {
    ctx.log.warn("Algolia reconcile failed", {
      error: error instanceof Error ? error.name : "Error",
    });
    if (!finalAttempt) throw error;
    if (message.runId) await accountChunk(ctx, message.runId, message.chunkId, 0, message.ids.length);
    return { indexed: 0, failed: message.ids.length };
  }
}
