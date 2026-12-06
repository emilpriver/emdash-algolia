import { useCallback, useEffect, useId, useState } from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { t as ANALYTICS_RANGES } from "./analytics-types-BFibF0Is.mjs";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
// src/analytics-chart.ts
const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec"
];
function niceTicks(maxValue) {
	const rawStep = (Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 4) / 4;
	const magnitude = 10 ** Math.floor(Math.log10(rawStep));
	const normalized = rawStep / magnitude;
	let niceNormalized;
	if (normalized <= 1) niceNormalized = 1;
	else if (normalized <= 2) niceNormalized = 2;
	else if (normalized <= 5) niceNormalized = 5;
	else niceNormalized = 10;
	const step = Math.max(1, niceNormalized * magnitude);
	return {
		max: step * 4,
		ticks: [
			0,
			step,
			step * 2,
			step * 3,
			step * 4
		]
	};
}
function formatCompactCount(value) {
	if (value >= 1e6) {
		const scaled = value / 1e6;
		return `${scaled >= 10 || Number.isInteger(scaled) ? Math.round(scaled) : scaled.toFixed(1)}M`;
	}
	if (value >= 1e3) {
		const scaled = value / 1e3;
		return `${scaled >= 10 || Number.isInteger(scaled) ? Math.round(scaled) : scaled.toFixed(1)}K`;
	}
	return String(Math.round(value));
}
function formatAxisDate(date, interval) {
	const parts = date.split("-").map(Number);
	const year = parts[0];
	const month = parts[1];
	if (!year || !month || month < 1 || month > 12) return date;
	const monthName = MONTHS[month - 1];
	if (interval === "month") return `${monthName} ${year}`;
	const day = parts[2];
	if (!day || day < 1 || day > 31) return `${monthName} ${year}`;
	return `${monthName} ${day}`;
}
function clamp(value, min, max) {
	return Math.max(min, Math.min(max, value));
}
function buildSmoothLinePath(points, minY, maxY) {
	if (points.length === 0) return "";
	const first = points[0];
	if (points.length === 1) return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;
	const n = points.length;
	const slopes = [];
	for (let i = 0; i < n - 1; i += 1) {
		const dx = points[i + 1].x - points[i].x;
		slopes.push(dx === 0 ? 0 : (points[i + 1].y - points[i].y) / dx);
	}
	const tangents = new Array(n).fill(0);
	tangents[0] = slopes[0];
	tangents[n - 1] = slopes[n - 2];
	for (let i = 1; i < n - 1; i += 1) {
		const prev = slopes[i - 1];
		const next = slopes[i];
		tangents[i] = prev * next <= 0 ? 0 : (prev + next) / 2;
	}
	for (let i = 0; i < n - 1; i += 1) {
		const slope = slopes[i];
		if (slope === 0) {
			tangents[i] = 0;
			tangents[i + 1] = 0;
		} else {
			const a = tangents[i] / slope;
			const b = tangents[i + 1] / slope;
			const sumSq = a * a + b * b;
			if (sumSq > 9) {
				const scale = 3 / Math.sqrt(sumSq);
				tangents[i] = scale * a * slope;
				tangents[i + 1] = scale * b * slope;
			}
		}
	}
	const commands = [`M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`];
	for (let i = 0; i < n - 1; i += 1) {
		const p0 = points[i];
		const p1 = points[i + 1];
		const dx = (p1.x - p0.x) / 3;
		const c1x = p0.x + dx;
		const c1y = clamp(p0.y + tangents[i] * dx, minY, maxY);
		const c2x = p1.x - dx;
		const c2y = clamp(p1.y - tangents[i + 1] * dx, minY, maxY);
		commands.push(`C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`);
	}
	return commands.join(" ");
}
function buildAreaPath(linePath, points, baselineY) {
	if (!linePath || points.length < 2) return "";
	const first = points[0];
	return `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}
// src/sync-format.ts
function formatTimestamp(iso, locale) {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return iso;
	return new Intl.DateTimeFormat(locale, {
		month: "short",
		day: "numeric",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	}).format(date);
}
function formatDuration(startedAt, updatedAt) {
	const start = Date.parse(startedAt);
	const end = Date.parse(updatedAt);
	if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "—";
	const ms = end - start;
	if (ms < 1e3) return "<1s";
	if (ms < 1e4) return `${(ms / 1e3).toFixed(1)}s`;
	const totalSeconds = Math.round(ms / 1e3);
	if (totalSeconds < 60) return `${totalSeconds}s`;
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	if (minutes < 60) return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	const remMinutes = minutes % 60;
	return remMinutes > 0 ? `${hours}h ${remMinutes}m` : `${hours}h`;
}
// src/admin.tsx
const STATUS_URL = "/_emdash/api/plugins/emdash-algolia/sync-status";
const START_URL = "/_emdash/api/plugins/emdash-algolia/sync-start";
const STOP_URL = "/_emdash/api/plugins/emdash-algolia/sync-stop";
const ANALYTICS_URL = "/_emdash/api/plugins/emdash-algolia/analytics";
const PRESENCE_URL = "/_emdash/api/plugins/emdash-algolia/presence";
const STATUS_LABEL = {
	running: "Syncing",
	done: "Complete",
	failed: "Failed",
	cancelled: "Stopped"
};
function actionButtonStyle(kind, disabled) {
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
		opacity: disabled ? .6 : 1
	};
}
const CHART_WIDTH = 800;
const CHART_HEIGHT = 220;
const CHART_PAD = {
	top: 14,
	right: 18,
	bottom: 30,
	left: 44
};
const CHART_STROKE = "#3b82f6";
function SearchAreaChart({ days, interval, hoveredIndex, onHover }) {
	const gradientId = useId();
	if (days.length === 0) return /* @__PURE__ */ jsx("p", {
		style: {
			margin: 0,
			fontSize: "0.875rem",
			color: MUTED_TEXT
		},
		children: "No search counts in this range."
	});
	const plotWidth = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
	const plotHeight = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;
	const baselineY = CHART_PAD.top + plotHeight;
	const { max, ticks } = niceTicks(Math.max(...days.map((day) => day.count), 0));
	const points = days.map((day, idx) => {
		return {
			x: days.length === 1 ? CHART_PAD.left + plotWidth / 2 : CHART_PAD.left + idx / (days.length - 1) * plotWidth,
			y: baselineY - day.count / max * plotHeight
		};
	});
	const singlePoint = points.length === 1 ? points[0] : null;
	const linePath = singlePoint ? `M ${CHART_PAD.left.toFixed(2)} ${singlePoint.y.toFixed(2)} L ${(CHART_PAD.left + plotWidth).toFixed(2)} ${singlePoint.y.toFixed(2)}` : buildSmoothLinePath(points, CHART_PAD.top, baselineY);
	const areaPath = singlePoint ? `${linePath} L ${(CHART_PAD.left + plotWidth).toFixed(2)} ${baselineY.toFixed(2)} L ${CHART_PAD.left.toFixed(2)} ${baselineY.toFixed(2)} Z` : buildAreaPath(linePath, points, baselineY);
	const activePoint = hoveredIndex !== null && points[hoveredIndex] ? points[hoveredIndex] : null;
	const stepWidth = days.length > 1 ? plotWidth / (days.length - 1) : plotWidth;
	return /* @__PURE__ */ jsx("div", {
		style: {
			width: "100%",
			overflowX: "auto"
		},
		children: /* @__PURE__ */ jsxs("svg", {
			viewBox: `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`,
			role: "img",
			"aria-label": days.map((day) => `${day.date}: ${day.count}`).join(", "),
			style: {
				width: "100%",
				minWidth: "24rem",
				height: "auto",
				display: "block"
			},
			onMouseLeave: () => onHover(null),
			children: [
				/* @__PURE__ */ jsx("defs", { children: /* @__PURE__ */ jsxs("linearGradient", {
					id: gradientId,
					x1: "0",
					y1: "0",
					x2: "0",
					y2: "1",
					children: [
						/* @__PURE__ */ jsx("stop", {
							offset: "0%",
							stopColor: "#2563eb",
							stopOpacity: "0.34"
						}),
						/* @__PURE__ */ jsx("stop", {
							offset: "65%",
							stopColor: "#1d4ed8",
							stopOpacity: "0.1"
						}),
						/* @__PURE__ */ jsx("stop", {
							offset: "100%",
							stopColor: "#1d4ed8",
							stopOpacity: "0"
						})
					]
				}) }),
				ticks.map((tick) => {
					const y = baselineY - tick / max * plotHeight;
					return /* @__PURE__ */ jsxs("g", { children: [/* @__PURE__ */ jsx("line", {
						x1: CHART_PAD.left,
						y1: y,
						x2: CHART_WIDTH - CHART_PAD.right,
						y2: y,
						stroke: "currentColor",
						strokeOpacity: tick === 0 ? .14 : .08,
						strokeDasharray: tick === 0 ? void 0 : "2 4"
					}), /* @__PURE__ */ jsx("text", {
						x: CHART_PAD.left - 10,
						y: y + 4,
						textAnchor: "end",
						fill: "currentColor",
						fillOpacity: "0.45",
						fontSize: "11",
						children: formatCompactCount(tick)
					})] }, tick);
				}),
				areaPath ? /* @__PURE__ */ jsx("path", {
					d: areaPath,
					fill: `url(#${gradientId})`
				}) : null,
				linePath ? /* @__PURE__ */ jsx("path", {
					d: linePath,
					fill: "none",
					stroke: CHART_STROKE,
					strokeWidth: "2",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				}) : null,
				activePoint ? /* @__PURE__ */ jsxs("g", { children: [
					/* @__PURE__ */ jsx("line", {
						x1: activePoint.x,
						y1: CHART_PAD.top,
						x2: activePoint.x,
						y2: baselineY,
						stroke: "currentColor",
						strokeOpacity: "0.22",
						strokeDasharray: "2 3"
					}),
					/* @__PURE__ */ jsx("circle", {
						cx: activePoint.x,
						cy: activePoint.y,
						r: "5.5",
						fill: CHART_STROKE,
						fillOpacity: "0.25"
					}),
					/* @__PURE__ */ jsx("circle", {
						cx: activePoint.x,
						cy: activePoint.y,
						r: "3",
						fill: CHART_STROKE
					})
				] }) : singlePoint ? /* @__PURE__ */ jsx("circle", {
					cx: singlePoint.x,
					cy: singlePoint.y,
					r: "3.5",
					fill: CHART_STROKE
				}) : null,
				days.map((day, idx) => {
					const pt = points[idx];
					const hitX = days.length === 1 ? CHART_PAD.left : Math.max(CHART_PAD.left, pt.x - stepWidth / 2);
					const hitRight = days.length === 1 ? CHART_PAD.left + plotWidth : Math.min(CHART_PAD.left + plotWidth, pt.x + stepWidth / 2);
					return /* @__PURE__ */ jsxs("g", { children: [/* @__PURE__ */ jsx("text", {
						x: pt.x,
						y: 212,
						textAnchor: days.length === 1 ? "middle" : idx === 0 ? "start" : idx === days.length - 1 ? "end" : "middle",
						fill: "currentColor",
						fillOpacity: hoveredIndex === idx ? .9 : .45,
						fontSize: "11",
						children: formatAxisDate(day.date, interval)
					}), /* @__PURE__ */ jsx("rect", {
						x: hitX,
						y: CHART_PAD.top,
						width: Math.max(1, hitRight - hitX),
						height: plotHeight + CHART_PAD.bottom,
						fill: "transparent",
						style: { cursor: "crosshair" },
						onMouseEnter: () => onHover(idx),
						children: /* @__PURE__ */ jsx("title", { children: `${formatAxisDate(day.date, interval)}: ${day.count} searches` })
					})] }, day.date);
				})
			]
		})
	});
}
function AnalyticsIndexCard({ row, interval }) {
	const [hoveredIndex, setHoveredIndex] = useState(null);
	const hoveredDay = hoveredIndex !== null ? row.days[hoveredIndex] ?? null : null;
	return /* @__PURE__ */ jsxs("li", {
		style: {
			display: "grid",
			gap: "1rem",
			padding: "1.15rem 1.25rem 1rem",
			borderRadius: "0.5rem",
			border: `1px solid ${BORDER_COLOR}`,
			background: "color-mix(in srgb, currentColor 2%, transparent)"
		},
		children: [
			/* @__PURE__ */ jsxs("div", {
				style: {
					display: "flex",
					flexWrap: "wrap",
					alignItems: "flex-start",
					justifyContent: "space-between",
					gap: "0.75rem"
				},
				children: [/* @__PURE__ */ jsxs("div", {
					style: {
						display: "grid",
						gap: "0.2rem"
					},
					children: [/* @__PURE__ */ jsxs("div", {
						style: {
							display: "flex",
							alignItems: "center",
							gap: "0.5rem",
							flexWrap: "wrap"
						},
						children: [/* @__PURE__ */ jsx("strong", {
							style: {
								fontSize: "1rem",
								fontWeight: 600
							},
							children: row.indexName
						}), /* @__PURE__ */ jsx("span", {
							style: {
								fontSize: "0.75rem",
								padding: "0.15rem 0.5rem",
								borderRadius: "9999px",
								border: `1px solid ${BORDER_COLOR}`,
								color: MUTED_TEXT
							},
							children: row.collections.join(", ")
						})]
					}), /* @__PURE__ */ jsx("span", {
						style: {
							fontSize: "0.825rem",
							color: MUTED_TEXT
						},
						children: "Searches over the selected time range."
					})]
				}), /* @__PURE__ */ jsxs("div", {
					style: {
						display: "flex",
						alignItems: "center",
						gap: "1.25rem",
						flexWrap: "wrap"
					},
					children: [
						hoveredDay ? /* @__PURE__ */ jsxs("div", {
							style: {
								display: "grid",
								gap: "0.1rem",
								textAlign: "right"
							},
							children: [/* @__PURE__ */ jsx("span", {
								style: {
									fontSize: "0.72rem",
									color: MUTED_TEXT
								},
								children: formatAxisDate(hoveredDay.date, interval)
							}), /* @__PURE__ */ jsxs("strong", {
								style: {
									fontSize: "0.95rem",
									fontVariantNumeric: "tabular-nums",
									color: CHART_STROKE
								},
								children: [
									hoveredDay.count,
									" ",
									hoveredDay.count === 1 ? "search" : "searches"
								]
							})]
						}) : null,
						/* @__PURE__ */ jsxs("div", {
							style: {
								display: "grid",
								gap: "0.1rem",
								textAlign: "right"
							},
							children: [/* @__PURE__ */ jsx("span", {
								style: {
									fontSize: "0.72rem",
									color: MUTED_TEXT
								},
								children: "Records"
							}), /* @__PURE__ */ jsx("strong", {
								style: {
									fontSize: "0.95rem",
									fontVariantNumeric: "tabular-nums"
								},
								children: row.records === null ? "—" : `${row.recordsApproximate ? "~" : ""}${row.records.toLocaleString()}`
							})]
						}),
						/* @__PURE__ */ jsxs("div", {
							style: {
								display: "grid",
								gap: "0.1rem",
								textAlign: "right"
							},
							children: [/* @__PURE__ */ jsx("span", {
								style: {
									fontSize: "0.72rem",
									color: MUTED_TEXT
								},
								children: "Total searches"
							}), /* @__PURE__ */ jsx("strong", {
								style: {
									fontSize: "0.95rem",
									fontVariantNumeric: "tabular-nums"
								},
								children: row.searches === null ? "—" : row.searches.toLocaleString()
							})]
						})
					]
				})]
			}),
			row.searches === null ? /* @__PURE__ */ jsx("p", {
				style: {
					margin: 0,
					fontSize: "0.85rem",
					color: MUTED_TEXT
				},
				children: "Searches unavailable."
			}) : /* @__PURE__ */ jsx(SearchAreaChart, {
				days: row.days,
				interval,
				hoveredIndex,
				onHover: setHoveredIndex
			}),
			row.error ? /* @__PURE__ */ jsx("p", {
				style: {
					margin: 0,
					fontSize: "0.825rem",
					color: "#f87171"
				},
				children: row.error
			}) : null
		]
	});
}
const STATUS_STYLE = {
	running: {
		dot: "#38bdf8",
		bg: "rgba(56, 189, 248, 0.12)",
		border: "rgba(56, 189, 248, 0.3)",
		text: "#38bdf8"
	},
	done: {
		dot: "#22c55e",
		bg: "rgba(34, 197, 94, 0.12)",
		border: "rgba(34, 197, 94, 0.3)",
		text: "#22c55e"
	},
	failed: {
		dot: "#f87171",
		bg: "rgba(248, 113, 113, 0.12)",
		border: "rgba(248, 113, 113, 0.3)",
		text: "#f87171"
	},
	cancelled: {
		dot: "#fbbf24",
		bg: "rgba(251, 191, 36, 0.12)",
		border: "rgba(251, 191, 36, 0.3)",
		text: "#fbbf24"
	}
};
const BORDER_COLOR = "color-mix(in srgb, currentColor 14%, transparent)";
const SUBTLE_BG = "color-mix(in srgb, currentColor 4%, transparent)";
const MUTED_TEXT = "color-mix(in srgb, currentColor 62%, transparent)";
const tableHeaderCellStyle = {
	textAlign: "left",
	padding: "0.65rem 0.85rem",
	fontSize: "0.75rem",
	fontWeight: 600,
	letterSpacing: "0.03em",
	textTransform: "uppercase",
	color: MUTED_TEXT,
	borderBottom: `1px solid ${BORDER_COLOR}`,
	whiteSpace: "nowrap"
};
const tableCellStyle = {
	padding: "0.75rem 0.85rem",
	fontSize: "0.875rem",
	verticalAlign: "middle",
	borderBottom: `1px solid ${BORDER_COLOR}`
};
function StatusBadge({ status }) {
	const tone = STATUS_STYLE[status];
	return /* @__PURE__ */ jsxs("span", {
		style: {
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
			whiteSpace: "nowrap"
		},
		children: [/* @__PURE__ */ jsx("span", {
			"aria-hidden": "true",
			style: {
				width: "0.45rem",
				height: "0.45rem",
				borderRadius: "9999px",
				background: tone.dot
			}
		}), STATUS_LABEL[status]]
	});
}
function SyncPage() {
	const [status, setStatus] = useState(null);
	const [error, setError] = useState(null);
	const [pending, setPending] = useState(false);
	const [starting, setStarting] = useState(false);
	const watching = status?.status === "running" || Boolean(status?.runs.some((run) => run.status === "running"));
	const syncing = watching || starting;
	const load = useCallback(async () => {
		try {
			const response = await apiFetch(STATUS_URL);
			setStatus(await parseApiResponse(response, "Could not load sync status."));
			setError(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not load sync status.");
		}
	}, []);
	useEffect(() => {
		load();
	}, [load]);
	useEffect(() => {
		if (!watching) return;
		const timer = setInterval(() => {
			load();
		}, 2e3);
		return () => clearInterval(timer);
	}, [watching, load]);
	async function run(url) {
		const isStart = url === START_URL;
		setPending(true);
		if (isStart) setStarting(true);
		try {
			const response = await apiFetch(url, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: "{}"
			});
			setStatus(await parseApiResponse(response, "Sync request failed."));
			setError(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Sync request failed.");
		} finally {
			setPending(false);
			if (isStart) setStarting(false);
		}
	}
	const liveCollection = status?.status === "running" ? status.collection : null;
	return /* @__PURE__ */ jsxs("section", {
		style: {
			display: "grid",
			gap: "1.5rem",
			maxWidth: "56rem"
		},
		children: [
			/* @__PURE__ */ jsxs("header", {
				style: {
					display: "flex",
					flexWrap: "wrap",
					alignItems: "flex-start",
					justifyContent: "space-between",
					gap: "1rem"
				},
				children: [/* @__PURE__ */ jsxs("div", {
					style: {
						display: "grid",
						gap: "0.35rem",
						maxWidth: "38rem"
					},
					children: [/* @__PURE__ */ jsx("h1", {
						style: {
							fontSize: "1.5rem",
							fontWeight: 600,
							margin: 0
						},
						children: "Sync to Algolia"
					}), /* @__PURE__ */ jsx("p", {
						style: {
							margin: 0,
							fontSize: "0.9rem",
							color: MUTED_TEXT,
							lineHeight: 1.5
						},
						children: "Queues published entries in enabled collections for Algolia. Drafts, scheduled posts, and unpublished edits are skipped."
					})]
				}), watching ? /* @__PURE__ */ jsx("button", {
					type: "button",
					disabled: pending,
					onClick: () => void run(STOP_URL),
					style: actionButtonStyle("stop", pending),
					children: "Stop sync"
				}) : /* @__PURE__ */ jsx("button", {
					type: "button",
					disabled: pending,
					onClick: () => void run(START_URL),
					style: actionButtonStyle("start", pending),
					children: starting ? "Syncing…" : "Start sync"
				})]
			}),
			error ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				style: {
					margin: 0,
					padding: "0.75rem 0.9rem",
					borderRadius: "0.5rem",
					border: "1px solid rgba(248, 113, 113, 0.35)",
					background: "rgba(248, 113, 113, 0.1)",
					color: "#f87171",
					fontSize: "0.875rem"
				},
				children: error
			}) : null,
			syncing ? /* @__PURE__ */ jsxs("div", {
				role: "status",
				"aria-live": "polite",
				style: {
					display: "grid",
					gap: "0.5rem",
					padding: "0.9rem 1rem",
					borderRadius: "0.5rem",
					border: `1px solid ${STATUS_STYLE.running.border}`,
					background: STATUS_STYLE.running.bg
				},
				children: [
					/* @__PURE__ */ jsxs("div", {
						style: {
							display: "flex",
							alignItems: "center",
							justifyContent: "space-between",
							gap: "0.75rem"
						},
						children: [/* @__PURE__ */ jsxs("strong", {
							style: { fontSize: "0.9rem" },
							children: ["Syncing", liveCollection ? ` · ${liveCollection}` : "…"]
						}), status?.status === "running" ? /* @__PURE__ */ jsxs("span", {
							style: {
								fontSize: "0.825rem",
								fontVariantNumeric: "tabular-nums",
								color: MUTED_TEXT
							},
							children: [
								"Indexed ",
								status.indexed,
								" · Failed ",
								status.failed
							]
						}) : null]
					}),
					/* @__PURE__ */ jsx("progress", {
						"aria-label": "Sync in progress",
						style: {
							width: "100%",
							height: "0.45rem"
						}
					}),
					status?.status === "running" && status.message ? /* @__PURE__ */ jsx("span", {
						style: {
							fontSize: "0.825rem",
							color: MUTED_TEXT
						},
						children: status.message
					}) : null
				]
			}) : /* @__PURE__ */ jsx("span", {
				role: "status",
				"aria-live": "polite",
				style: {
					position: "absolute",
					width: 1,
					height: 1,
					overflow: "hidden"
				},
				children: "Not syncing"
			}),
			/* @__PURE__ */ jsxs("div", {
				style: {
					display: "grid",
					gap: "0.6rem"
				},
				children: [/* @__PURE__ */ jsx("h2", {
					style: {
						fontSize: "0.95rem",
						fontWeight: 600,
						margin: 0
					},
					children: "Indexes"
				}), status && status.indexes.length > 0 ? /* @__PURE__ */ jsx("ul", {
					style: {
						display: "flex",
						flexWrap: "wrap",
						gap: "0.5rem",
						margin: 0,
						padding: 0,
						listStyle: "none"
					},
					children: status.indexes.map((row) => /* @__PURE__ */ jsxs("li", {
						style: {
							display: "inline-flex",
							alignItems: "center",
							gap: "0.4rem",
							padding: "0.3rem 0.65rem",
							borderRadius: "0.375rem",
							border: `1px solid ${BORDER_COLOR}`,
							background: SUBTLE_BG,
							fontSize: "0.85rem"
						},
						children: [
							/* @__PURE__ */ jsx("span", {
								style: { fontWeight: 500 },
								children: row.collection
							}),
							/* @__PURE__ */ jsx("span", {
								style: { color: MUTED_TEXT },
								children: "→"
							}),
							/* @__PURE__ */ jsx("code", {
								style: { fontSize: "0.8rem" },
								children: row.indexName
							})
						]
					}, `${row.collection}:${row.indexName}`))
				}) : /* @__PURE__ */ jsx("p", {
					style: {
						margin: 0,
						fontSize: "0.875rem",
						color: MUTED_TEXT
					},
					children: "No collection is set to sync."
				})]
			}),
			/* @__PURE__ */ jsxs("div", {
				style: {
					display: "grid",
					gap: "0.6rem"
				},
				children: [/* @__PURE__ */ jsx("h2", {
					style: {
						fontSize: "0.95rem",
						fontWeight: 600,
						margin: 0
					},
					children: "Sync history"
				}), status && status.runs.length > 0 ? /* @__PURE__ */ jsx("div", {
					style: {
						overflowX: "auto",
						borderRadius: "0.5rem",
						border: `1px solid ${BORDER_COLOR}`,
						background: SUBTLE_BG
					},
					children: /* @__PURE__ */ jsxs("table", {
						style: {
							width: "100%",
							borderCollapse: "collapse"
						},
						children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [
							/* @__PURE__ */ jsx("th", {
								scope: "col",
								style: tableHeaderCellStyle,
								children: "Status"
							}),
							/* @__PURE__ */ jsx("th", {
								scope: "col",
								style: tableHeaderCellStyle,
								children: "Collection"
							}),
							/* @__PURE__ */ jsx("th", {
								scope: "col",
								style: {
									...tableHeaderCellStyle,
									textAlign: "right"
								},
								children: "Indexed"
							}),
							/* @__PURE__ */ jsx("th", {
								scope: "col",
								style: {
									...tableHeaderCellStyle,
									textAlign: "right"
								},
								children: "Failed"
							}),
							/* @__PURE__ */ jsx("th", {
								scope: "col",
								style: tableHeaderCellStyle,
								children: "Started"
							}),
							/* @__PURE__ */ jsx("th", {
								scope: "col",
								style: {
									...tableHeaderCellStyle,
									textAlign: "right"
								},
								children: "Duration"
							})
						] }) }), /* @__PURE__ */ jsx("tbody", { children: status.runs.map((item, idx) => {
							const cellStyle = idx === status.runs.length - 1 ? {
								...tableCellStyle,
								borderBottom: "none"
							} : tableCellStyle;
							const showNote = (item.status === "failed" || item.status === "running") && Boolean(item.message);
							return /* @__PURE__ */ jsxs("tr", { children: [
								/* @__PURE__ */ jsx("td", {
									style: cellStyle,
									children: /* @__PURE__ */ jsxs("div", {
										style: {
											display: "grid",
											gap: "0.25rem",
											justifyItems: "start"
										},
										children: [/* @__PURE__ */ jsx(StatusBadge, { status: item.status }), showNote ? /* @__PURE__ */ jsx("span", {
											style: {
												fontSize: "0.78rem",
												color: MUTED_TEXT
											},
											children: item.message
										}) : null]
									})
								}),
								/* @__PURE__ */ jsx("td", {
									style: cellStyle,
									children: item.collection ? /* @__PURE__ */ jsx("code", {
										style: { fontSize: "0.825rem" },
										children: item.collection
									}) : /* @__PURE__ */ jsx("span", {
										style: { color: MUTED_TEXT },
										children: "—"
									})
								}),
								/* @__PURE__ */ jsx("td", {
									style: {
										...cellStyle,
										textAlign: "right",
										fontVariantNumeric: "tabular-nums",
										fontWeight: 500
									},
									children: item.indexed
								}),
								/* @__PURE__ */ jsx("td", {
									style: {
										...cellStyle,
										textAlign: "right",
										fontVariantNumeric: "tabular-nums",
										color: item.failed > 0 ? "#f87171" : MUTED_TEXT,
										fontWeight: item.failed > 0 ? 600 : 400
									},
									children: item.failed
								}),
								/* @__PURE__ */ jsx("td", {
									style: {
										...cellStyle,
										whiteSpace: "nowrap"
									},
									title: item.startedAt,
									children: formatTimestamp(item.startedAt)
								}),
								/* @__PURE__ */ jsx("td", {
									style: {
										...cellStyle,
										textAlign: "right",
										whiteSpace: "nowrap",
										fontVariantNumeric: "tabular-nums",
										color: MUTED_TEXT
									},
									title: `Updated ${formatTimestamp(item.updatedAt)} (${item.updatedAt})`,
									children: item.status === "running" ? "Running…" : formatDuration(item.startedAt, item.updatedAt)
								})
							] }, item.id);
						}) })]
					})
				}) : /* @__PURE__ */ jsx("p", {
					style: {
						margin: 0,
						fontSize: "0.875rem",
						color: MUTED_TEXT
					},
					children: status ? "No syncs yet." : "Loading syncs…"
				})]
			})
		]
	});
}
const selectStyle = {
	font: "inherit",
	fontSize: "0.875rem",
	padding: "0.45rem 0.65rem",
	borderRadius: "0.375rem",
	border: `1px solid ${BORDER_COLOR}`,
	background: SUBTLE_BG,
	color: "inherit"
};
function AnalyticsPage() {
	const [stats, setStats] = useState(null);
	const [error, setError] = useState(null);
	const [pending, setPending] = useState(false);
	const [rangeDays, setRangeDays] = useState(7);
	const [interval, setInterval] = useState("day");
	const load = useCallback(async () => {
		setPending(true);
		try {
			const params = new URLSearchParams({
				days: String(rangeDays),
				interval
			});
			const response = await apiFetch(`${ANALYTICS_URL}?${params}`);
			setStats(await parseApiResponse(response, "Could not load analytics."));
			setError(null);
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not load analytics.");
		} finally {
			setPending(false);
		}
	}, [rangeDays, interval]);
	useEffect(() => {
		load();
	}, [load]);
	const region = stats?.region === "de" ? "Europe" : stats?.region === "us" ? "United States" : null;
	return /* @__PURE__ */ jsxs("section", {
		style: {
			display: "grid",
			gap: "1.5rem",
			maxWidth: "64rem"
		},
		children: [
			/* @__PURE__ */ jsxs("header", {
				style: {
					display: "flex",
					flexWrap: "wrap",
					alignItems: "flex-end",
					justifyContent: "space-between",
					gap: "1rem"
				},
				children: [/* @__PURE__ */ jsxs("div", {
					style: {
						display: "grid",
						gap: "0.35rem"
					},
					children: [/* @__PURE__ */ jsxs("div", {
						style: {
							display: "flex",
							alignItems: "center",
							gap: "0.6rem",
							flexWrap: "wrap"
						},
						children: [/* @__PURE__ */ jsx("h1", {
							style: {
								fontSize: "1.5rem",
								fontWeight: 600,
								margin: 0
							},
							children: "Analytics"
						}), region ? /* @__PURE__ */ jsx("span", {
							style: {
								fontSize: "0.75rem",
								padding: "0.18rem 0.55rem",
								borderRadius: "9999px",
								border: `1px solid ${BORDER_COLOR}`,
								background: SUBTLE_BG,
								color: MUTED_TEXT
							},
							children: region
						}) : null]
					}), /* @__PURE__ */ jsx("p", {
						style: {
							margin: 0,
							fontSize: "0.9rem",
							color: MUTED_TEXT
						},
						children: "Record counts and Algolia search traffic across enabled indexes."
					})]
				}), /* @__PURE__ */ jsxs("div", {
					style: {
						display: "flex",
						alignItems: "flex-end",
						gap: "0.65rem",
						flexWrap: "wrap"
					},
					children: [
						/* @__PURE__ */ jsxs("label", {
							style: {
								display: "grid",
								gap: "0.25rem",
								fontSize: "0.75rem",
								color: MUTED_TEXT
							},
							children: ["Range", /* @__PURE__ */ jsx("select", {
								value: rangeDays,
								disabled: pending,
								onChange: (event) => setRangeDays(Number(event.target.value)),
								style: selectStyle,
								children: ANALYTICS_RANGES.map((days) => /* @__PURE__ */ jsx("option", {
									value: days,
									children: days === 1 ? "Last 1 day" : `Last ${days} days`
								}, days))
							})]
						}),
						/* @__PURE__ */ jsxs("label", {
							style: {
								display: "grid",
								gap: "0.25rem",
								fontSize: "0.75rem",
								color: MUTED_TEXT
							},
							children: ["Interval", /* @__PURE__ */ jsxs("select", {
								value: interval,
								disabled: pending,
								onChange: (event) => setInterval(event.target.value),
								style: selectStyle,
								children: [
									/* @__PURE__ */ jsx("option", {
										value: "day",
										children: "Day"
									}),
									/* @__PURE__ */ jsx("option", {
										value: "week",
										children: "Week"
									}),
									/* @__PURE__ */ jsx("option", {
										value: "month",
										children: "Month"
									})
								]
							})]
						}),
						stats ? /* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: pending,
							onClick: () => void load(),
							style: actionButtonStyle("start", pending),
							children: pending ? "Loading…" : "Refresh"
						}) : null
					]
				})]
			}),
			error ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				style: {
					margin: 0,
					padding: "0.75rem 0.9rem",
					borderRadius: "0.5rem",
					border: "1px solid rgba(248, 113, 113, 0.35)",
					background: "rgba(248, 113, 113, 0.1)",
					color: "#f87171",
					fontSize: "0.875rem"
				},
				children: error
			}) : null,
			stats && !stats.configured ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				style: {
					margin: 0,
					padding: "0.75rem 0.9rem",
					borderRadius: "0.5rem",
					border: `1px solid ${BORDER_COLOR}`,
					background: SUBTLE_BG,
					fontSize: "0.875rem"
				},
				children: stats.message
			}) : null,
			stats?.configured ? /* @__PURE__ */ jsxs(Fragment, { children: [stats.message ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				style: {
					margin: 0,
					padding: "0.75rem 0.9rem",
					borderRadius: "0.5rem",
					border: `1px solid ${BORDER_COLOR}`,
					background: SUBTLE_BG,
					fontSize: "0.875rem"
				},
				children: stats.message
			}) : null, stats.indexes.length > 0 ? /* @__PURE__ */ jsx("ul", {
				style: {
					display: "grid",
					gap: "1rem",
					margin: 0,
					padding: 0,
					listStyle: "none"
				},
				children: stats.indexes.map((row) => /* @__PURE__ */ jsx(AnalyticsIndexCard, {
					row,
					interval: stats.interval
				}, row.indexName))
			}) : null] }) : null,
			!stats && !error ? /* @__PURE__ */ jsx("p", {
				style: {
					margin: 0,
					fontSize: "0.875rem",
					color: MUTED_TEXT
				},
				children: "Loading stats…"
			}) : null
		]
	});
}
function presenceCopy(status, entryStatus) {
	if (status.message) return status.message;
	if (!status.indexName || status.present === null) return "Algolia could not be checked.";
	if (status.present) return `In the ${status.indexName} index.`;
	if (entryStatus && entryStatus !== "published") return `Not in the ${status.indexName} index. Only a published entry is added.`;
	return `Not in the ${status.indexName} index.`;
}
function AlgoliaPresencePanel({ collection, entry }) {
	const [status, setStatus] = useState(null);
	const [error, setError] = useState(null);
	const [pending, setPending] = useState(false);
	const load = useCallback(async () => {
		setPending(true);
		try {
			const response = await apiFetch(`${PRESENCE_URL}?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(entry.id)}`);
			setStatus(await parseApiResponse(response, "Could not check Algolia."));
			setError(null);
		} catch (cause) {
			setStatus(null);
			setError(cause instanceof Error ? cause.message : "Could not check Algolia.");
		} finally {
			setPending(false);
		}
	}, [collection, entry.id]);
	useEffect(() => {
		load();
	}, [
		load,
		entry.status,
		entry.updatedAt
	]);
	return /* @__PURE__ */ jsxs("div", {
		style: {
			display: "grid",
			gap: "0.5rem"
		},
		children: [/* @__PURE__ */ jsx("p", {
			role: "status",
			style: { margin: 0 },
			children: error ? error : status ? presenceCopy(status, entry.status) : "Checking Algolia…"
		}), /* @__PURE__ */ jsx("button", {
			type: "button",
			disabled: pending,
			onClick: () => void load(),
			style: actionButtonStyle("stop", pending),
			children: pending ? "Checking…" : "Check again"
		})]
	});
}
function OpenConfiguration() {
	useEffect(() => {
		const location = globalThis.location;
		if (!location) return;
		const path = location.pathname.replace(/\/+$/, "");
		if (!path.endsWith("/settings")) location.assign(`${path}/settings`);
	}, []);
	return null;
}
const pages = {
	"/": OpenConfiguration,
	"/sync": SyncPage,
	"/analytics": AnalyticsPage
};
const contentEditorPanels = [{
	id: "presence",
	title: "Algolia",
	component: AlgoliaPresencePanel
}];
export { AlgoliaPresencePanel, AnalyticsPage, SyncPage, contentEditorPanels, pages };
