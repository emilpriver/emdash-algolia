import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

import type { SyncRun, SyncStatus } from "./sync-types.js";

const STATUS_URL = "/_emdash/api/plugins/emdash-algolia/sync-status";
const START_URL = "/_emdash/api/plugins/emdash-algolia/sync-start";
const STOP_URL = "/_emdash/api/plugins/emdash-algolia/sync-stop";

const STATUS_LABEL: Record<SyncRun["status"], string> = {
  running: "Running",
  done: "Complete",
  failed: "Failed",
  cancelled: "Stopped",
};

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
  const watching = status?.status === "running" || Boolean(status?.runs.some((run) => run.status === "running"));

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
    setPending(true);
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
    }
  }

  return (
    <section style={{ display: "grid", gap: "1rem", maxWidth: "40rem" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Sync to Algolia</h1>
      <p>
        Published entries in enabled collections are sent in the background. Drafts, scheduled posts, and
        unpublished edits stay out. This page keeps earlier syncs and checks progress every few seconds while one
        is running.
      </p>
      {error ? <p role="alert">{error}</p> : null}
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
      {watching ? (
        <button type="button" disabled={pending} onClick={() => void run(STOP_URL)}>
          Stop sync
        </button>
      ) : (
        <button type="button" disabled={pending} onClick={() => void run(START_URL)}>
          Start sync
        </button>
      )}
    </section>
  );
}

export const pages = {
  "/sync": SyncPage,
};
