import { PluginSettingEncryptionError } from "emdash";

import { isAppId, isCollectionSlug, isIndexName, isRecord } from "./values.js";

export interface SettingsStore {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
}

export interface IndexRow {
  collection: string;
  indexName: string;
  enabled: boolean;
}

export interface AlgoliaConfig {
  appId: string;
  writeApiKey: string;
  queryApiKey: string;
  indexes: IndexRow[];
}

export type AnalyticsRegion = "us" | "de";

export interface SettingsSnapshot {
  appId: string;
  writeKeySet: boolean;
  queryKeySet: boolean;
  analyticsKeySet: boolean;
  analyticsRegion: AnalyticsRegion;
  indexes: IndexRow[];
}

export interface ApplySettingsResult {
  ok: boolean;
  message: string;
}

const SECRET_LIMIT = 256;

export function normalizeIndexRows(value: unknown): IndexRow[] {
  if (!Array.isArray(value)) return [];
  const rows: IndexRow[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.collection !== "string") continue;
    if (!isCollectionSlug(item.collection)) continue;
    const indexName = typeof item.indexName === "string" ? item.indexName.trim() : "";
    if (indexName !== "" && !isIndexName(indexName)) continue;
    rows.push({
      collection: item.collection,
      indexName,
      enabled: item.enabled === true && isIndexName(indexName),
    });
  }
  return rows;
}

function credentialsFromSettings(values: Record<string, unknown>): AlgoliaConfig | null {
  const appId = typeof values.appId === "string" ? values.appId.trim() : "";
  if (!isAppId(appId)) return null;
  return {
    appId,
    writeApiKey: typeof values.writeApiKey === "string" ? values.writeApiKey : "",
    queryApiKey: typeof values.queryApiKey === "string" ? values.queryApiKey : "",
    indexes: normalizeIndexRows(values.indexes),
  };
}

export function configFromSettings(values: Record<string, unknown>): AlgoliaConfig | null {
  const config = credentialsFromSettings(values);
  if (!config || config.writeApiKey.length === 0) return null;
  return config;
}

export function searchConfigFromSettings(values: Record<string, unknown>): AlgoliaConfig | null {
  const config = credentialsFromSettings(values);
  if (!config || config.queryApiKey.length === 0) return null;
  return config;
}

export function snapshotFromSettings(values: Record<string, unknown>): SettingsSnapshot {
  const appId = typeof values.appId === "string" ? values.appId.trim() : "";
  return {
    appId: isAppId(appId) ? appId : "",
    writeKeySet: typeof values.writeApiKey === "string" && values.writeApiKey.length > 0,
    queryKeySet: typeof values.queryApiKey === "string" && values.queryApiKey.length > 0,
    analyticsKeySet: typeof values.analyticsApiKey === "string" && values.analyticsApiKey.length > 0,
    analyticsRegion: values.analyticsRegion === "de" ? "de" : "us",
    indexes: normalizeIndexRows(values.indexes),
  };
}

export async function readSettings(store: SettingsStore): Promise<Record<string, unknown>> {
  const [appId, writeApiKey, queryApiKey, analyticsApiKey, analyticsRegion, indexes] = await Promise.all([
    store.get("appId"),
    store.get("writeApiKey"),
    store.get("queryApiKey"),
    store.get("analyticsApiKey"),
    store.get("analyticsRegion"),
    store.get("indexes"),
  ]);
  return {
    appId: appId ?? undefined,
    writeApiKey: writeApiKey ?? undefined,
    queryApiKey: queryApiKey ?? undefined,
    analyticsApiKey: analyticsApiKey ?? undefined,
    analyticsRegion: analyticsRegion ?? undefined,
    indexes: indexes ?? undefined,
  };
}

export function indexFor(config: AlgoliaConfig, collection: string): string | null {
  const row = config.indexes.find((item) => item.collection === collection && item.enabled);
  return row?.indexName ?? null;
}

function submittedSecret(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed;
}

export async function applySettings(
  store: SettingsStore,
  collections: string[],
  values: Record<string, unknown>,
): Promise<ApplySettingsResult> {
  const appId = typeof values.app_id === "string" ? values.app_id.trim() : "";
  if (appId !== "" && !isAppId(appId)) {
    return { ok: false, message: "Application ID must contain only letters and numbers." };
  }

  const writeApiKey = submittedSecret(values.write_api_key);
  const queryApiKey = submittedSecret(values.query_api_key);
  const analyticsApiKey = submittedSecret(values.analytics_api_key);
  if (
    (writeApiKey && writeApiKey.length > SECRET_LIMIT) ||
    (queryApiKey && queryApiKey.length > SECRET_LIMIT) ||
    (analyticsApiKey && analyticsApiKey.length > SECRET_LIMIT)
  ) {
    return { ok: false, message: "API keys must be 256 characters or fewer." };
  }

  const previous = normalizeIndexRows(await store.get("indexes"));
  const problems: string[] = [];
  const indexes: IndexRow[] = [];
  for (const collection of collections) {
    if (!isCollectionSlug(collection)) continue;
    const enabled = values[`sync_${collection}`] === true;
    const submittedName = values[`index_${collection}`];
    const submitted = typeof submittedName === "string" ? submittedName.trim() : "";
    const prior = previous.find((row) => row.collection === collection);
    if (enabled && submitted === "") {
      problems.push(`${collection} needs an index name`);
      indexes.push({ collection, indexName: "", enabled: false });
      continue;
    }
    if (submitted !== "" && !isIndexName(submitted)) {
      problems.push(`${collection} has an invalid index name`);
      indexes.push({
        collection,
        indexName: prior?.indexName ?? "",
        enabled: false,
      });
      continue;
    }
    indexes.push({
      collection,
      indexName: submitted,
      enabled: enabled && isIndexName(submitted),
    });
  }

  try {
    if (writeApiKey) await store.set("writeApiKey", writeApiKey);
    if (queryApiKey) await store.set("queryApiKey", queryApiKey);
    if (analyticsApiKey) await store.set("analyticsApiKey", analyticsApiKey);
    if (values.analytics_region === "us" || values.analytics_region === "de") {
      await store.set("analyticsRegion", values.analytics_region);
    }
  } catch (error) {
    if (error instanceof PluginSettingEncryptionError) {
      return {
        ok: false,
        message: "Set EMDASH_ENCRYPTION_KEY before saving API keys.",
      };
    }
    throw error;
  }

  if (appId === "") await store.delete("appId");
  else await store.set("appId", appId);
  await store.set("indexes", indexes);

  if (problems.length > 0) {
    return {
      ok: false,
      message: `Saved credentials. ${problems.join(". ")}.`,
    };
  }
  return { ok: true, message: "Settings saved." };
}
