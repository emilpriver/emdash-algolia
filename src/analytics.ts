import type { PluginContext, RouteContext } from "emdash";

import {
  ANALYTICS_RANGES,
  type AnalyticsInterval,
  type AnalyticsRange,
  type AnalyticsStatus,
  type IndexStat,
  type SearchDay,
} from "./analytics-types.js";
import { createAlgoliaClient, type FetchLike } from "./algolia.js";
import { AlgoliaRequestError } from "./errors.js";
import { normalizeIndexRows, readSettings, snapshotFromSettings, type IndexRow } from "./settings.js";
import { isRecord, redact } from "./values.js";

export const ANALYTICS_KEY_REQUIRED =
  "An Analytics API key is required to see stats. Save one in Settings.";

function fetchFrom(ctx: PluginContext): FetchLike | null {
  if (!ctx.http) return null;
  return (url, init) => ctx.http!.fetch(url, init);
}

function distinctIndexes(rows: IndexRow[]): Array<{ indexName: string; collections: string[] }> {
  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.enabled || !row.indexName) continue;
    const collections = grouped.get(row.indexName) ?? [];
    collections.push(row.collection);
    grouped.set(row.indexName, collections);
  }
  return [...grouped.entries()].map(([indexName, collections]) => ({ indexName, collections }));
}

function failure(error: unknown): string {
  return error instanceof AlgoliaRequestError ? error.message : "Algolia stats could not be loaded.";
}

async function readJson(response: Response, apiKey: string): Promise<unknown> {
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel().catch(() => undefined);
    throw new AlgoliaRequestError(response.status, `Algolia responded with HTTP ${response.status}.`);
  }
  if (!response.ok) {
    const body = redact(await response.text(), apiKey).slice(0, 180);
    throw new AlgoliaRequestError(
      response.status,
      body
        ? `Algolia responded with HTTP ${response.status}: ${body}`
        : `Algolia responded with HTTP ${response.status}.`,
    );
  }
  return response.json();
}

function countOf(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function searchWindow(rangeDays: AnalyticsRange, now = new Date()): { startDate: string; endDate: string } {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (rangeDays - 1));
  return { startDate: isoDay(start), endDate: isoDay(end) };
}

function queryText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function analyticsQuery(input: unknown): { rangeDays: AnalyticsRange; interval: AnalyticsInterval } {
  const record = isRecord(input) ? input : {};
  const days = queryText(record.days);
  const interval = queryText(record.interval);
  return {
    rangeDays: ANALYTICS_RANGES.find((range) => range === Number(days)) ?? 7,
    interval: interval === "week" || interval === "month" ? interval : "day",
  };
}

function weekStart(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() - (weekday === 0 ? 6 : weekday - 1));
  return isoDay(date);
}

export function bucketSearchDays(days: SearchDay[], interval: AnalyticsInterval): SearchDay[] {
  if (interval === "day") return days;
  const grouped = new Map<string, number>();
  for (const day of days) {
    const key = interval === "week" ? weekStart(day.date) : day.date.slice(0, 7);
    grouped.set(key, (grouped.get(key) ?? 0) + day.count);
  }
  return [...grouped.entries()].map(([date, count]) => ({ date, count }));
}

function daysOf(value: unknown): Array<{ date: string; count: number }> {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item) => {
      if (!isRecord(item) || typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return [];
      const count = countOf(item.count);
      return count === null ? [] : [{ date: item.date, count }];
    })
    .sort((left, right) => (left.date < right.date ? -1 : left.date > right.date ? 1 : 0));
}

async function recordCount(
  appId: string,
  queryKey: string,
  indexName: string,
  fetchImpl: FetchLike,
): Promise<{ records: number | null; recordsApproximate: boolean; error: string | null }> {
  try {
    const client = createAlgoliaClient(appId, queryKey, fetchImpl);
    const payload = await client.search(indexName, {
      query: "",
      hitsPerPage: 0,
      analytics: false,
      attributesToRetrieve: [],
      attributesToHighlight: [],
    });
    const body = isRecord(payload) ? payload : {};
    const records = countOf(body.nbHits);
    if (records === null) {
      return { records: null, recordsApproximate: false, error: "Algolia did not return a record count." };
    }
    const exhaustive = isRecord(body.exhaustive) ? body.exhaustive.nbHits : undefined;
    return {
      records,
      recordsApproximate: exhaustive === false || body.exhaustiveNbHits === false,
      error: null,
    };
  } catch (error) {
    return { records: null, recordsApproximate: false, error: failure(error) };
  }
}

async function searchCount(
  appId: string,
  apiKey: string,
  region: "us" | "de",
  indexName: string,
  window: { startDate: string; endDate: string },
  fetchImpl: FetchLike,
): Promise<{ searches: number | null; days: SearchDay[]; error: string | null }> {
  try {
    const params = new URLSearchParams({
      index: indexName,
      startDate: window.startDate,
      endDate: window.endDate,
    });
    const response = await fetchImpl(
      `https://analytics.${region}.algolia.com/2/searches/count?${params}`,
      {
        method: "GET",
        redirect: "manual",
        headers: {
          accept: "application/json",
          "x-algolia-application-id": appId,
          "x-algolia-api-key": apiKey,
        },
      },
    );
    const payload = await readJson(response, apiKey);
    const body = isRecord(payload) ? payload : {};
    const searches = countOf(body.count);
    if (searches === null) {
      return { searches: null, days: [], error: "Algolia did not return a search count." };
    }
    return { searches, days: daysOf(body.dates), error: null };
  } catch (error) {
    return { searches: null, days: [], error: failure(error) };
  }
}

async function loadIndex(
  appId: string,
  analyticsKey: string,
  queryKey: string,
  region: "us" | "de",
  index: { indexName: string; collections: string[] },
  window: { startDate: string; endDate: string },
  interval: AnalyticsInterval,
  fetchImpl: FetchLike,
): Promise<IndexStat> {
  const [records, searches] = await Promise.all([
    queryKey
      ? recordCount(appId, queryKey, index.indexName, fetchImpl)
      : Promise.resolve({
          records: null,
          recordsApproximate: false,
          error: "Save a query key to see how many records are in the index.",
        }),
    searchCount(appId, analyticsKey, region, index.indexName, window, fetchImpl),
  ]);
  const error = [records.error, searches.error].filter((item) => item).join(" ");
  return {
    indexName: index.indexName,
    collections: index.collections,
    records: records.records,
    recordsApproximate: records.recordsApproximate,
    searches: searches.searches,
    days: bucketSearchDays(searches.days, interval),
    error: error || null,
  };
}

export async function handleAnalytics(ctx: RouteContext): Promise<AnalyticsStatus> {
  const query = analyticsQuery(ctx.input);
  const window = searchWindow(query.rangeDays);
  const base = {
    rangeDays: query.rangeDays,
    interval: query.interval,
    startDate: window.startDate,
    endDate: window.endDate,
    indexes: [] as IndexStat[],
  };
  const stored = await readSettings(ctx.settings);
  const snapshot = snapshotFromSettings(stored);
  const analyticsKey = stored.analyticsApiKey;
  if (!snapshot.analyticsKeySet || typeof analyticsKey !== "string") {
    return { ...base, configured: false, message: ANALYTICS_KEY_REQUIRED, region: null };
  }
  const region = snapshot.analyticsRegion;
  if (!snapshot.appId) {
    return { ...base, configured: true, message: "Save an Application ID before loading stats.", region };
  }
  const indexes = distinctIndexes(normalizeIndexRows(stored.indexes));
  if (indexes.length === 0) {
    return {
      ...base,
      configured: true,
      message: "Turn on Sync for a collection and save an index name before loading stats.",
      region,
    };
  }
  const fetchImpl = fetchFrom(ctx);
  if (!fetchImpl) {
    return { ...base, configured: true, message: "Stats could not be loaded.", region };
  }
  const queryKey = typeof stored.queryApiKey === "string" ? stored.queryApiKey : "";
  return {
    ...base,
    configured: true,
    message: null,
    region,
    indexes: await Promise.all(
      indexes.map((index) =>
        loadIndex(snapshot.appId, analyticsKey, queryKey, region, index, window, query.interval, fetchImpl),
      ),
    ),
  };
}
