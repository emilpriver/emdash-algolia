import { useCallback, useEffect, useId, useState, type CSSProperties } from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";

import {
  buildAreaPath,
  buildSmoothLinePath,
  formatAxisDate,
  formatCompactCount,
  niceTicks,
} from "./analytics-chart.js";
import {
  ANALYTICS_RANGES,
  type AnalyticsInterval,
  type AnalyticsRange,
  type AnalyticsStatus,
  type SearchDay,
} from "./analytics-types.js";
import type { PresenceStatus } from "./presence-types.js";
import { formatDuration, formatTimestamp } from "./sync-format.js";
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
    border: kind === "start" ? "1px solid color-mix(in srgb, currentColor 22%, transparent)" : "1px solid #1c1917",
    borderRadius: "0.375rem",
    background: kind === "start" ? "#1c1917" : "#fff",
    color: kind === "start" ? "#fff" : "#1c1917",
    padding: "0.5rem 0.9rem",
    font: "inherit",
    fontSize: "0.875rem",
    fontWeight: 600,
    lineHeight: 1.2,
    cursor: disabled ? "default" : "pointer",
    opacity: disabled ? 0.6 : 1,
  };
}

const CHART_WIDTH = 800;
const CHART_HEIGHT = 220;
const CHART_PAD = { top: 14, right: 18, bottom: 30, left: 44 };
const CHART_STROKE = "#3b82f6";

function SearchAreaChart({
  days,
  interval,
  hoveredIndex,
  onHover,
}: {
  days: SearchDay[];
  interval: AnalyticsInterval;
  hoveredIndex: number | null;
  onHover: (index: number | null) => void;
}) {
  const gradientId = useId();
  if (days.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: "0.875rem", color: MUTED_TEXT }}>
        No search counts in this range.
      </p>
    );
  }

  const plotWidth = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
  const plotHeight = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;
  const baselineY = CHART_PAD.top + plotHeight;
  const peak = Math.max(...days.map((day) => day.count), 0);
  const { max, ticks } = niceTicks(peak);

  const points = days.map((day, idx) => {
    const x =
      days.length === 1
        ? CHART_PAD.left + plotWidth / 2
        : CHART_PAD.left + (idx / (days.length - 1)) * plotWidth;
    const y = baselineY - (day.count / max) * plotHeight;
    return { x, y };
  });

  const singlePoint = points.length === 1 ? points[0]! : null;
  const linePath = singlePoint
    ? `M ${CHART_PAD.left.toFixed(2)} ${singlePoint.y.toFixed(2)} L ${(CHART_PAD.left + plotWidth).toFixed(2)} ${singlePoint.y.toFixed(2)}`
    : buildSmoothLinePath(points, CHART_PAD.top, baselineY);
  const areaPath = singlePoint
    ? `${linePath} L ${(CHART_PAD.left + plotWidth).toFixed(2)} ${baselineY.toFixed(2)} L ${CHART_PAD.left.toFixed(2)} ${baselineY.toFixed(2)} Z`
    : buildAreaPath(linePath, points, baselineY);

  const activePoint = hoveredIndex !== null && points[hoveredIndex] ? points[hoveredIndex]! : null;
  const stepWidth = days.length > 1 ? plotWidth / (days.length - 1) : plotWidth;

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        role="img"
        aria-label={days.map((day) => `${day.date}: ${day.count}`).join(", ")}
        style={{ width: "100%", minWidth: "24rem", height: "auto", display: "block" }}
        onMouseLeave={() => onHover(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.34" />
            <stop offset="65%" stopColor="#1d4ed8" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => {
          const y = baselineY - (tick / max) * plotHeight;
          return (
            <g key={tick}>
              <line
                x1={CHART_PAD.left}
                y1={y}
                x2={CHART_WIDTH - CHART_PAD.right}
                y2={y}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.14 : 0.08}
                strokeDasharray={tick === 0 ? undefined : "2 4"}
              />
              <text
                x={CHART_PAD.left - 10}
                y={y + 4}
                textAnchor="end"
                fill="currentColor"
                fillOpacity="0.45"
                fontSize="11"
              >
                {formatCompactCount(tick)}
              </text>
            </g>
          );
        })}

        {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
        {linePath ? (
          <path
            d={linePath}
            fill="none"
            stroke={CHART_STROKE}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {activePoint ? (
          <g>
            <line
              x1={activePoint.x}
              y1={CHART_PAD.top}
              x2={activePoint.x}
              y2={baselineY}
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeDasharray="2 3"
            />
            <circle cx={activePoint.x} cy={activePoint.y} r="5.5" fill={CHART_STROKE} fillOpacity="0.25" />
            <circle cx={activePoint.x} cy={activePoint.y} r="3" fill={CHART_STROKE} />
          </g>
        ) : singlePoint ? (
          <circle cx={singlePoint.x} cy={singlePoint.y} r="3.5" fill={CHART_STROKE} />
        ) : null}

        {days.map((day, idx) => {
          const pt = points[idx]!;
          const hitX = days.length === 1 ? CHART_PAD.left : Math.max(CHART_PAD.left, pt.x - stepWidth / 2);
          const hitRight =
            days.length === 1
              ? CHART_PAD.left + plotWidth
              : Math.min(CHART_PAD.left + plotWidth, pt.x + stepWidth / 2);
          return (
            <g key={day.date}>
              <text
                x={pt.x}
                y={CHART_HEIGHT - 8}
                textAnchor={
                  days.length === 1 ? "middle" : idx === 0 ? "start" : idx === days.length - 1 ? "end" : "middle"
                }
                fill="currentColor"
                fillOpacity={hoveredIndex === idx ? 0.9 : 0.45}
                fontSize="11"
              >
                {formatAxisDate(day.date, interval)}
              </text>
              <rect
                x={hitX}
                y={CHART_PAD.top}
                width={Math.max(1, hitRight - hitX)}
                height={plotHeight + CHART_PAD.bottom}
                fill="transparent"
                style={{ cursor: "crosshair" }}
                onMouseEnter={() => onHover(idx)}
              >
                <title>{`${formatAxisDate(day.date, interval)}: ${day.count} searches`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function AnalyticsIndexCard({
  row,
  interval,
}: {
  row: AnalyticsStatus["indexes"][number];
  interval: AnalyticsInterval;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const hoveredDay = hoveredIndex !== null ? row.days[hoveredIndex] ?? null : null;

  return (
    <li
      style={{
        display: "grid",
        gap: "1rem",
        padding: "1.15rem 1.25rem 1rem",
        borderRadius: "0.5rem",
        border: `1px solid ${BORDER_COLOR}`,
        background: "color-mix(in srgb, currentColor 2%, transparent)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.75rem",
        }}
      >
        <div style={{ display: "grid", gap: "0.2rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
            <strong style={{ fontSize: "1rem", fontWeight: 600 }}>{row.indexName}</strong>
            <span
              style={{
                fontSize: "0.75rem",
                padding: "0.15rem 0.5rem",
                borderRadius: "9999px",
                border: `1px solid ${BORDER_COLOR}`,
                color: MUTED_TEXT,
              }}
            >
              {row.collections.join(", ")}
            </span>
          </div>
          <span style={{ fontSize: "0.825rem", color: MUTED_TEXT }}>
            Searches over the selected time range.
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1.25rem", flexWrap: "wrap" }}>
          {hoveredDay ? (
            <div style={{ display: "grid", gap: "0.1rem", textAlign: "right" }}>
              <span style={{ fontSize: "0.72rem", color: MUTED_TEXT }}>
                {formatAxisDate(hoveredDay.date, interval)}
              </span>
              <strong style={{ fontSize: "0.95rem", fontVariantNumeric: "tabular-nums", color: CHART_STROKE }}>
                {hoveredDay.count} {hoveredDay.count === 1 ? "search" : "searches"}
              </strong>
            </div>
          ) : null}
          <div style={{ display: "grid", gap: "0.1rem", textAlign: "right" }}>
            <span style={{ fontSize: "0.72rem", color: MUTED_TEXT }}>Records</span>
            <strong style={{ fontSize: "0.95rem", fontVariantNumeric: "tabular-nums" }}>
              {row.records === null ? "—" : `${row.recordsApproximate ? "~" : ""}${row.records.toLocaleString()}`}
            </strong>
          </div>
          <div style={{ display: "grid", gap: "0.1rem", textAlign: "right" }}>
            <span style={{ fontSize: "0.72rem", color: MUTED_TEXT }}>Total searches</span>
            <strong style={{ fontSize: "0.95rem", fontVariantNumeric: "tabular-nums" }}>
              {row.searches === null ? "—" : row.searches.toLocaleString()}
            </strong>
          </div>
        </div>
      </div>

      {row.searches === null ? (
        <p style={{ margin: 0, fontSize: "0.85rem", color: MUTED_TEXT }}>Searches unavailable.</p>
      ) : (
        <SearchAreaChart
          days={row.days}
          interval={interval}
          hoveredIndex={hoveredIndex}
          onHover={setHoveredIndex}
        />
      )}

      {row.error ? (
        <p style={{ margin: 0, fontSize: "0.825rem", color: "#f87171" }}>{row.error}</p>
      ) : null}
    </li>
  );
}

const STATUS_STYLE: Record<SyncRun["status"], { dot: string; bg: string; border: string; text: string }> = {
  running: {
    dot: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.12)",
    border: "rgba(56, 189, 248, 0.3)",
    text: "#38bdf8",
  },
  done: {
    dot: "#22c55e",
    bg: "rgba(34, 197, 94, 0.12)",
    border: "rgba(34, 197, 94, 0.3)",
    text: "#22c55e",
  },
  failed: {
    dot: "#f87171",
    bg: "rgba(248, 113, 113, 0.12)",
    border: "rgba(248, 113, 113, 0.3)",
    text: "#f87171",
  },
  cancelled: {
    dot: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.12)",
    border: "rgba(251, 191, 36, 0.3)",
    text: "#fbbf24",
  },
};

const BORDER_COLOR = "color-mix(in srgb, currentColor 14%, transparent)";
const SUBTLE_BG = "color-mix(in srgb, currentColor 4%, transparent)";
const MUTED_TEXT = "color-mix(in srgb, currentColor 62%, transparent)";

const tableHeaderCellStyle: CSSProperties = {
  textAlign: "left",
  padding: "0.65rem 0.85rem",
  fontSize: "0.75rem",
  fontWeight: 600,
  letterSpacing: "0.03em",
  textTransform: "uppercase",
  color: MUTED_TEXT,
  borderBottom: `1px solid ${BORDER_COLOR}`,
  whiteSpace: "nowrap",
};

const tableCellStyle: CSSProperties = {
  padding: "0.75rem 0.85rem",
  fontSize: "0.875rem",
  verticalAlign: "middle",
  borderBottom: `1px solid ${BORDER_COLOR}`,
};

function StatusBadge({ status }: { status: SyncRun["status"] }) {
  const tone = STATUS_STYLE[status];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.4rem",
        padding: "0.2rem 0.55rem",
        borderRadius: "9999px",
        fontSize: "0.75rem",
        fontWeight: 600,
        lineHeight: 1.2,
        background: tone.bg,
        border: `1px solid ${tone.border}`,
        color: tone.text,
        whiteSpace: "nowrap",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: "0.45rem",
          height: "0.45rem",
          borderRadius: "9999px",
          background: tone.dot,
        }}
      />
      {STATUS_LABEL[status]}
    </span>
  );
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
    <section style={{ display: "grid", gap: "1.5rem", maxWidth: "56rem" }}>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "1rem",
        }}
      >
        <div style={{ display: "grid", gap: "0.35rem", maxWidth: "38rem" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>Sync to Algolia</h1>
          <p style={{ margin: 0, fontSize: "0.9rem", color: MUTED_TEXT, lineHeight: 1.5 }}>
            Queues published entries in enabled collections for Algolia. Drafts, scheduled posts, and unpublished edits
            are skipped.
          </p>
        </div>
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
      </header>

      {error ? (
        <p
          role="alert"
          style={{
            margin: 0,
            padding: "0.75rem 0.9rem",
            borderRadius: "0.5rem",
            border: "1px solid rgba(248, 113, 113, 0.35)",
            background: "rgba(248, 113, 113, 0.1)",
            color: "#f87171",
            fontSize: "0.875rem",
          }}
        >
          {error}
        </p>
      ) : null}

      {syncing ? (
        <div
          role="status"
          aria-live="polite"
          style={{
            display: "grid",
            gap: "0.5rem",
            padding: "0.9rem 1rem",
            borderRadius: "0.5rem",
            border: `1px solid ${STATUS_STYLE.running.border}`,
            background: STATUS_STYLE.running.bg,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
            <strong style={{ fontSize: "0.9rem" }}>
              Syncing{liveCollection ? ` · ${liveCollection}` : "…"}
            </strong>
            {status?.status === "running" ? (
              <span style={{ fontSize: "0.825rem", fontVariantNumeric: "tabular-nums", color: MUTED_TEXT }}>
                Indexed {status.indexed} · Failed {status.failed}
              </span>
            ) : null}
          </div>
          <progress aria-label="Sync in progress" style={{ width: "100%", height: "0.45rem" }} />
          {status?.status === "running" && status.message ? (
            <span style={{ fontSize: "0.825rem", color: MUTED_TEXT }}>{status.message}</span>
          ) : null}
        </div>
      ) : (
        <span role="status" aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
          Not syncing
        </span>
      )}

      <div style={{ display: "grid", gap: "0.6rem" }}>
        <h2 style={{ fontSize: "0.95rem", fontWeight: 600, margin: 0 }}>Indexes</h2>
        {status && status.indexes.length > 0 ? (
          <ul
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              margin: 0,
              padding: 0,
              listStyle: "none",
            }}
          >
            {status.indexes.map((row) => (
              <li
                key={`${row.collection}:${row.indexName}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  padding: "0.3rem 0.65rem",
                  borderRadius: "0.375rem",
                  border: `1px solid ${BORDER_COLOR}`,
                  background: SUBTLE_BG,
                  fontSize: "0.85rem",
                }}
              >
                <span style={{ fontWeight: 500 }}>{row.collection}</span>
                <span style={{ color: MUTED_TEXT }}>→</span>
                <code style={{ fontSize: "0.8rem" }}>{row.indexName}</code>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: 0, fontSize: "0.875rem", color: MUTED_TEXT }}>No collection is set to sync.</p>
        )}
      </div>

      <div style={{ display: "grid", gap: "0.6rem" }}>
        <h2 style={{ fontSize: "0.95rem", fontWeight: 600, margin: 0 }}>Sync history</h2>
        {status && status.runs.length > 0 ? (
          <div
            style={{
              overflowX: "auto",
              borderRadius: "0.5rem",
              border: `1px solid ${BORDER_COLOR}`,
              background: SUBTLE_BG,
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th scope="col" style={tableHeaderCellStyle}>
                    Status
                  </th>
                  <th scope="col" style={tableHeaderCellStyle}>
                    Collection
                  </th>
                  <th scope="col" style={{ ...tableHeaderCellStyle, textAlign: "right" }}>
                    Indexed
                  </th>
                  <th scope="col" style={{ ...tableHeaderCellStyle, textAlign: "right" }}>
                    Failed
                  </th>
                  <th scope="col" style={tableHeaderCellStyle}>
                    Started
                  </th>
                  <th scope="col" style={{ ...tableHeaderCellStyle, textAlign: "right" }}>
                    Duration
                  </th>
                </tr>
              </thead>
              <tbody>
                {status.runs.map((item, idx) => {
                  const isLast = idx === status.runs.length - 1;
                  const cellStyle: CSSProperties = isLast
                    ? { ...tableCellStyle, borderBottom: "none" }
                    : tableCellStyle;
                  const showNote = (item.status === "failed" || item.status === "running") && Boolean(item.message);
                  return (
                    <tr key={item.id}>
                      <td style={cellStyle}>
                        <div style={{ display: "grid", gap: "0.25rem", justifyItems: "start" }}>
                          <StatusBadge status={item.status} />
                          {showNote ? (
                            <span style={{ fontSize: "0.78rem", color: MUTED_TEXT }}>{item.message}</span>
                          ) : null}
                        </div>
                      </td>
                      <td style={cellStyle}>
                        {item.collection ? (
                          <code style={{ fontSize: "0.825rem" }}>{item.collection}</code>
                        ) : (
                          <span style={{ color: MUTED_TEXT }}>—</span>
                        )}
                      </td>
                      <td style={{ ...cellStyle, textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: 500 }}>
                        {item.indexed}
                      </td>
                      <td
                        style={{
                          ...cellStyle,
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                          color: item.failed > 0 ? "#f87171" : MUTED_TEXT,
                          fontWeight: item.failed > 0 ? 600 : 400,
                        }}
                      >
                        {item.failed}
                      </td>
                      <td style={{ ...cellStyle, whiteSpace: "nowrap" }} title={item.startedAt}>
                        {formatTimestamp(item.startedAt)}
                      </td>
                      <td
                        style={{
                          ...cellStyle,
                          textAlign: "right",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                          color: MUTED_TEXT,
                        }}
                        title={`Updated ${formatTimestamp(item.updatedAt)} (${item.updatedAt})`}
                      >
                        {item.status === "running" ? "Running…" : formatDuration(item.startedAt, item.updatedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: "0.875rem", color: MUTED_TEXT }}>
            {status ? "No syncs yet." : "Loading syncs…"}
          </p>
        )}
      </div>
    </section>
  );
}

const selectStyle: CSSProperties = {
  font: "inherit",
  fontSize: "0.875rem",
  padding: "0.45rem 0.65rem",
  borderRadius: "0.375rem",
  border: `1px solid ${BORDER_COLOR}`,
  background: SUBTLE_BG,
  color: "inherit",
};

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
    <section style={{ display: "grid", gap: "1.5rem", maxWidth: "64rem" }}>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "1rem",
        }}
      >
        <div style={{ display: "grid", gap: "0.35rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>Analytics</h1>
            {region ? (
              <span
                style={{
                  fontSize: "0.75rem",
                  padding: "0.18rem 0.55rem",
                  borderRadius: "9999px",
                  border: `1px solid ${BORDER_COLOR}`,
                  background: SUBTLE_BG,
                  color: MUTED_TEXT,
                }}
              >
                {region}
              </span>
            ) : null}
          </div>
          <p style={{ margin: 0, fontSize: "0.9rem", color: MUTED_TEXT }}>
            Record counts and Algolia search traffic across enabled indexes.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: "0.65rem", flexWrap: "wrap" }}>
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.75rem", color: MUTED_TEXT }}>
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
          <label style={{ display: "grid", gap: "0.25rem", fontSize: "0.75rem", color: MUTED_TEXT }}>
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
          {stats ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => void load()}
              style={actionButtonStyle("start", pending)}
            >
              {pending ? "Loading…" : "Refresh"}
            </button>
          ) : null}
        </div>
      </header>

      {error ? (
        <p
          role="alert"
          style={{
            margin: 0,
            padding: "0.75rem 0.9rem",
            borderRadius: "0.5rem",
            border: "1px solid rgba(248, 113, 113, 0.35)",
            background: "rgba(248, 113, 113, 0.1)",
            color: "#f87171",
            fontSize: "0.875rem",
          }}
        >
          {error}
        </p>
      ) : null}

      {stats && !stats.configured ? (
        <p
          role="alert"
          style={{
            margin: 0,
            padding: "0.75rem 0.9rem",
            borderRadius: "0.5rem",
            border: `1px solid ${BORDER_COLOR}`,
            background: SUBTLE_BG,
            fontSize: "0.875rem",
          }}
        >
          {stats.message}
        </p>
      ) : null}

      {stats?.configured ? (
        <>
          {stats.message ? (
            <p
              role="alert"
              style={{
                margin: 0,
                padding: "0.75rem 0.9rem",
                borderRadius: "0.5rem",
                border: `1px solid ${BORDER_COLOR}`,
                background: SUBTLE_BG,
                fontSize: "0.875rem",
              }}
            >
              {stats.message}
            </p>
          ) : null}
          {stats.indexes.length > 0 ? (
            <ul style={{ display: "grid", gap: "1rem", margin: 0, padding: 0, listStyle: "none" }}>
              {stats.indexes.map((row) => (
                <AnalyticsIndexCard key={row.indexName} row={row} interval={stats.interval} />
              ))}
            </ul>
          ) : null}
        </>
      ) : null}

      {!stats && !error ? <p style={{ margin: 0, fontSize: "0.875rem", color: MUTED_TEXT }}>Loading stats…</p> : null}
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
