import type { RouteContext } from "emdash";

import { createAlgoliaClient, type FetchLike } from "./algolia.js";
import { AlgoliaRequestError } from "./errors.js";
import type { PresenceStatus } from "./presence-types.js";
import { readSettings, snapshotFromSettings } from "./settings.js";
import { isCollectionSlug, isObjectId } from "./values.js";

function fetchFrom(ctx: RouteContext): FetchLike | null {
  if (!ctx.http) return null;
  return (url, init) => ctx.http!.fetch(url, init);
}

function idle(message: string, indexName: string | null = null): PresenceStatus {
  return { present: null, indexName, message };
}

export async function handlePresence(ctx: RouteContext): Promise<PresenceStatus> {
  const url = new URL(ctx.request.url);
  const collection = url.searchParams.get("collection") ?? "";
  const id = url.searchParams.get("id") ?? "";
  if (!isCollectionSlug(collection) || !isObjectId(id)) {
    return idle("This entry cannot be looked up.");
  }

  const stored = await readSettings(ctx.settings);
  const snapshot = snapshotFromSettings(stored);
  const indexName = snapshot.indexes.find((row) => row.collection === collection && row.enabled)?.indexName ?? null;
  if (!indexName) return idle("This collection is not synced to Algolia.");
  const queryKey = stored.queryApiKey;
  if (!snapshot.appId || typeof queryKey !== "string" || queryKey.length === 0) {
    return idle("Save an Application ID and a query key before checking Algolia.");
  }

  const fetchImpl = fetchFrom(ctx);
  if (!fetchImpl) return idle("Algolia could not be checked.", indexName);

  try {
    const present = await createAlgoliaClient(snapshot.appId, queryKey, fetchImpl).hasObject(indexName, id);
    return { present, indexName, message: null };
  } catch (error) {
    const message = error instanceof AlgoliaRequestError ? error.message : "Algolia could not be checked.";
    return idle(message, indexName);
  }
}
