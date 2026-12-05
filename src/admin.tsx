import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

import {
  ANALYTICS_RANGES,
  type AnalyticsInterval,
  type AnalyticsRange,
  type AnalyticsStatus,
  type SearchDay,
} from "./analytics-types.js";
import type { PresenceStatus } from "./presence-types.js";
import type { SyncRun, SyncStatus } from "./sync-types.js";

const STATUS_URL = "/_emdash/api/plugins/emdash-algolia/sync-status";
const START_URL = "/_emdash/api/plugins/emdash-algolia/sync-start";
const STOP_URL = "/_emdash/api/plugins/emdash-algolia/sync-stop";
const ANALYTICS_URL = "/_emdash/api/plugins/emdash-algolia/analytics";
const PRESENCE_URL = "/_emdash/api/plugins/emdash-algolia/presence";

const STATUS_LABEL: Record<SyncRun["status"], string> = {
  running: "Syncing",
  done: "Complete",
  failed: "Failed",
  cancelled: "Stopped",
};

function actionButtonStyle(kind: "start" | "stop", disabled: boolean): CSSProperties {
  return {
    justifySelf: "start",
    width: "fit-content",
    appearance: "none",
    border: "1px solid #1c1917",
    borderRadius: "0.375rem",
    background: kind === "start" ? "#1c1917" : "#fff",
    color: kind === "start" ? "#fff" : "#1c1917",
    padding: "0.55rem 0.95rem",
    font: "inherit",
    fontWeight: 600,
    lineHeight: 1.2,
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.6 : 1,
  };
}

function barLabel(date: string, interval: AnalyticsInterval): string {
  return interval === "month" ? date : date.slice(5);
}

function SearchDays({ days, interval }: { days: SearchDay[]; interval: AnalyticsInterval }) {
  if (days.length === 0) return <span>No search counts in this range.</span>;
  const peak = Math.max(...days.map((day) => day.count), 1);
  return (
    <div style={{ overflowX: "auto" }}>
      <div
        role="img"
        aria-label={days.map((day) => `${day.date}: ${day.count}`).join(", ")}
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${days.length}, minmax(2.2rem, 1fr))`,
          gap: "0.35rem",
          alignItems: "end",
          minWidth: "100%",
        }}
      >
        {days.map((day) => (
          <div key={day.date} style={{ display: "grid", gap: "0.25rem", justifyItems: "center" }}>
            <span style={{ fontSize: "0.75rem" }}>{day.count}</span>
            <div style={{ height: "5rem", width: "100%", display: "flex", alignItems: "flex-end" }}>
              <div
                style={{
                  width: "100%",
                  height: `${Math.round((day.count / peak) * 100)}%`,
                  minHeight: day.count > 0 ? "2px" : 0,
                  background: "#1c1917",
                  borderRadius: "0.15rem 0.15rem 0 0",
                }}
              />
            </div>
            <span style={{ fontSize: "0.7rem" }}>{barLabel(day.date, interval)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SyncProgress({ run }: { run: SyncRun }) {
  if (run.status === "running") {
    return <progress aria-label="Sync in progress" style={{ width: "100%" }} />;
  }
  if (run.status === "done") {
    return <progress aria-label="Sync complete" max={1} value={1} style={{ width: "100%" }} />;
  }
  return null;
}

export function SyncPage() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [starting, setStarting] = useState(false);
  const watching = status?.status === "running" || Boolean(status?.runs.some((run) => run.status === "running"));
  const syncing = watching || starting;

  const load = useCallback(async () => {
    try {
      const response = await apiFetch(STATUS_URL);
      setStatus(await parseApiResponse<SyncStatus>(response, "Could not load sync status."));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load sync status.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(() => {
      void load();
    }, 2000);
    return () => clearInterval(timer);
  }, [watching, load]);

  async function run(url: string) {
    const isStart = url === START_URL;
    setPending(true);
    if (isStart) setStarting(true);
    try {
      const response = await apiFetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      setStatus(await parseApiResponse<SyncStatus>(response, "Sync request failed."));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sync request failed.");
    } finally {
      setPending(false);
      if (isStart) setStarting(false);
    }
  }

  const liveCollection = status?.status === "running" ? status.collection : null;

  return (
    <section style={{ display: "grid", gap: "1rem", maxWidth: "40rem" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Sync to Algolia</h1>
      <p>
        Published entries in enabled collections are sent in the background. When the worker has a queue, this
        page only lists ids and the queue writes Algolia. Drafts, scheduled posts, and unpublished edits stay out.
        This page keeps earlier syncs and checks progress every few seconds while one is running.
      </p>
      {error ? <p role="alert">{error}</p> : null}
      <div role="status" aria-live="polite" style={{ display: "grid", gap: "0.5rem" }}>
        <strong>{syncing ? "Syncing now" : "Not syncing"}</strong>
        {syncing ? (
          <>
            <span>{liveCollection ? `Collection: ${liveCollection}.` : "Sending published entries."}</span>
            <progress aria-label="Sync in progress" style={{ width: "100%" }} />
            {status?.status === "running" ? (
              <span>
                Indexed {status.indexed}. Failed {status.failed}.
              </span>
            ) : null}
            {status?.status === "running" && status.message ? <span>{status.message}</span> : null}
          </>
        ) : null}
        {watching ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => void run(STOP_URL)}
            style={actionButtonStyle("stop", pending)}
          >
            Stop sync
          </button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => void run(START_URL)}
            style={actionButtonStyle("start", pending)}
          >
            {starting ? "Syncing…" : "Start sync"}
          </button>
        )}
      </div>
      <h2 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Indexes</h2>
      {status && status.indexes.length > 0 ? (
        <ul>
          {status.indexes.map((row) => (
            <li key={`${row.collection}:${row.indexName}`}>
              {row.collection} → {row.indexName}
            </li>
          ))}
        </ul>
      ) : (
        <p>No collection is set to sync.</p>
      )}
      <h2 style={{ fontSize: "1.1rem", fontWeight: 600 }}>Syncs</h2>
      {status && status.runs.length > 0 ? (
        <ol style={{ display: "grid", gap: "1rem", margin: 0, padding: 0, listStyle: "none" }}>
          {status.runs.map((run) => (
            <li key={run.id} style={{ display: "grid", gap: "0.35rem" }}>
              <strong>
                {STATUS_LABEL[run.status]}
                {run.collection ? ` · ${run.collection}` : ""}
              </strong>
              <SyncProgress run={run} />
              <span>
                Indexed {run.indexed}. Failed {run.failed}.
              </span>
              {run.message ? <span>{run.message}</span> : null}
              <span>
                Started {run.startedAt}. Updated {run.updatedAt}.
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p>{status ? "No syncs yet." : "Loading syncs…"}</p>
      )}
    </section>
  );
}

const selectStyle: CSSProperties = { font: "inherit", padding: "0.4rem 0.5rem" };

export function AnalyticsPage() {
  const [stats, setStats] = useState<AnalyticsStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [rangeDays, setRangeDays] = useState<AnalyticsRange>(7);
  const [interval, setInterval] = useState<AnalyticsInterval>("day");

  const load = useCallback(async () => {
    setPending(true);
    try {
      const params = new URLSearchParams({ days: String(rangeDays), interval });
      const response = await apiFetch(`${ANALYTICS_URL}?${params}`);
      setStats(await parseApiResponse<AnalyticsStatus>(response, "Could not load analytics."));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load analytics.");
    } finally {
      setPending(false);
    }
  }, [rangeDays, interval]);

  useEffect(() => {
    void load();
  }, [load]);

  const region = stats?.region === "de" ? "Europe" : stats?.region === "us" ? "United States" : null;

  return (
    <section style={{ display: "grid", gap: "1rem", maxWidth: "40rem" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Analytics</h1>
      <p>Record counts use the query key. Search counts and the bars use the Analytics API key for the range below.</p>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Range
          <select
            value={rangeDays}
            disabled={pending}
            onChange={(event) => setRangeDays(Number(event.target.value) as AnalyticsRange)}
            style={selectStyle}
          >
            {ANALYTICS_RANGES.map((days) => (
              <option key={days} value={days}>
                {days === 1 ? "Last 1 day" : `Last ${days} days`}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: "grid", gap: "0.25rem" }}>
          Interval
          <select
            value={interval}
            disabled={pending}
            onChange={(event) => setInterval(event.target.value as AnalyticsInterval)}
            style={selectStyle}
          >
            <option value="day">Day</option>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
        </label>
      </div>
      {error ? <p role="alert">{error}</p> : null}
      {stats && !stats.configured ? <p role="alert">{stats.message}</p> : null}
      {stats?.configured ? (
        <>
          {region ? <p>Region: {region}.</p> : null}
          {stats.message ? <p role="alert">{stats.message}</p> : null}
          {stats.indexes.length > 0 ? (
            <ul style={{ display: "grid", gap: "1rem", margin: 0, padding: 0, listStyle: "none" }}>
              {stats.indexes.map((row) => (
                <li key={row.indexName} style={{ display: "grid", gap: "0.25rem" }}>
                  <strong>{row.indexName}</strong>
                  <span>{row.collections.join(", ")}</span>
                  <span>
                    {row.records === null
                      ? "Records unavailable."
                      : `${row.recordsApproximate ? "About " : ""}${row.records} records.`}
                  </span>
                  <span>
                    {row.searches === null ? "Searches unavailable." : `${row.searches} searches.`}
                  </span>
                  {row.searches === null ? null : <SearchDays days={row.days} interval={stats.interval} />}
                  {row.error ? <span>{row.error}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      {stats ? (
        <button type="button" disabled={pending} onClick={() => void load()} style={actionButtonStyle("start", pending)}>
          {pending ? "Loading…" : "Refresh"}
        </button>
      ) : (
        <p>Loading stats…</p>
      )}
    </section>
  );
}

function presenceCopy(status: PresenceStatus, entryStatus: string | undefined): string {
  if (status.message) return status.message;
  if (!status.indexName || status.present === null) return "Algolia could not be checked.";
  if (status.present) return `In the ${status.indexName} index.`;
  if (entryStatus && entryStatus !== "published") {
    return `Not in the ${status.indexName} index. Only a published entry is added.`;
  }
  return `Not in the ${status.indexName} index.`;
}

export function AlgoliaPresencePanel({
  collection,
  entry,
}: {
  collection: string;
  entry: { id: string; status?: string; updatedAt?: string };
}) {
  const [status, setStatus] = useState<PresenceStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    setPending(true);
    try {
      const response = await apiFetch(
        `${PRESENCE_URL}?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(entry.id)}`,
      );
      setStatus(await parseApiResponse<PresenceStatus>(response, "Could not check Algolia."));
      setError(null);
    } catch (cause) {
      setStatus(null);
      setError(cause instanceof Error ? cause.message : "Could not check Algolia.");
    } finally {
      setPending(false);
    }
  }, [collection, entry.id]);

  useEffect(() => {
    void load();
  }, [load, entry.status, entry.updatedAt]);

  return (
    <div style={{ display: "grid", gap: "0.5rem" }}>
      <p role="status" style={{ margin: 0 }}>
        {error ? error : status ? presenceCopy(status, entry.status) : "Checking Algolia…"}
      </p>
      <button type="button" disabled={pending} onClick={() => void load()} style={actionButtonStyle("stop", pending)}>
        {pending ? "Checking…" : "Check again"}
      </button>
    </div>
  );
}

function OpenConfiguration() {
  useEffect(() => {
    const location = (
      globalThis as { location?: { pathname: string; assign: (url: string) => void } }
    ).location;
    if (!location) return;
    const path = location.pathname.replace(/\/+$/, "");
    if (!path.endsWith("/settings")) location.assign(`${path}/settings`);
  }, []);
  return null;
}

export const pages = {
  "/": OpenConfiguration,
  "/sync": SyncPage,
  "/analytics": AnalyticsPage,
};

export const contentEditorPanels = [
  {
    id: "presence",
    title: "Algolia",
    component: AlgoliaPresencePanel,
  },
];
