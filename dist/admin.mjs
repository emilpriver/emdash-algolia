import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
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
		border: "1px solid #1c1917",
		borderRadius: "0.375rem",
		background: kind === "start" ? "#1c1917" : "#fff",
		color: kind === "start" ? "#fff" : "#1c1917",
		padding: "0.55rem 0.95rem",
		font: "inherit",
		fontWeight: 600,
		lineHeight: 1.2,
		cursor: disabled ? "default" : "pointer",
		opacity: disabled ? .6 : 1
	};
}
function barLabel(date, interval) {
	return interval === "month" ? date : date.slice(5);
}
function SearchDays({ days, interval }) {
	if (days.length === 0) return /* @__PURE__ */ jsx("span", { children: "No search counts in this range." });
	const peak = Math.max(...days.map((day) => day.count), 1);
	return /* @__PURE__ */ jsx("div", {
		style: { overflowX: "auto" },
		children: /* @__PURE__ */ jsx("div", {
			role: "img",
			"aria-label": days.map((day) => `${day.date}: ${day.count}`).join(", "),
			style: {
				display: "grid",
				gridTemplateColumns: `repeat(${days.length}, minmax(2.2rem, 1fr))`,
				gap: "0.35rem",
				alignItems: "end",
				minWidth: "100%"
			},
			children: days.map((day) => /* @__PURE__ */ jsxs("div", {
				style: {
					display: "grid",
					gap: "0.25rem",
					justifyItems: "center"
				},
				children: [
					/* @__PURE__ */ jsx("span", {
						style: { fontSize: "0.75rem" },
						children: day.count
					}),
					/* @__PURE__ */ jsx("div", {
						style: {
							height: "5rem",
							width: "100%",
							display: "flex",
							alignItems: "flex-end"
						},
						children: /* @__PURE__ */ jsx("div", { style: {
							width: "100%",
							height: `${Math.round(day.count / peak * 100)}%`,
							minHeight: day.count > 0 ? "2px" : 0,
							background: "#1c1917",
							borderRadius: "0.15rem 0.15rem 0 0"
						} })
					}),
					/* @__PURE__ */ jsx("span", {
						style: { fontSize: "0.7rem" },
						children: barLabel(day.date, interval)
					})
				]
			}, day.date))
		})
	});
}
function SyncProgress({ run }) {
	if (run.status === "running") return /* @__PURE__ */ jsx("progress", {
		"aria-label": "Sync in progress",
		style: { width: "100%" }
	});
	if (run.status === "done") return /* @__PURE__ */ jsx("progress", {
		"aria-label": "Sync complete",
		max: 1,
		value: 1,
		style: { width: "100%" }
	});
	return null;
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
			gap: "1rem",
			maxWidth: "40rem"
		},
		children: [
			/* @__PURE__ */ jsx("h1", {
				style: {
					fontSize: "1.5rem",
					fontWeight: 600
				},
				children: "Sync to Algolia"
			}),
			/* @__PURE__ */ jsx("p", { children: "Published entries in enabled collections are sent in the background. When the worker has a queue, this page only lists ids and the queue writes Algolia. Drafts, scheduled posts, and unpublished edits stay out. This page keeps earlier syncs and checks progress every few seconds while one is running." }),
			error ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				children: error
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				role: "status",
				"aria-live": "polite",
				style: {
					display: "grid",
					gap: "0.5rem"
				},
				children: [
					/* @__PURE__ */ jsx("strong", { children: syncing ? "Syncing now" : "Not syncing" }),
					syncing ? /* @__PURE__ */ jsxs(Fragment, { children: [
						/* @__PURE__ */ jsx("span", { children: liveCollection ? `Collection: ${liveCollection}.` : "Sending published entries." }),
						/* @__PURE__ */ jsx("progress", {
							"aria-label": "Sync in progress",
							style: { width: "100%" }
						}),
						status?.status === "running" ? /* @__PURE__ */ jsxs("span", { children: [
							"Indexed ",
							status.indexed,
							". Failed ",
							status.failed,
							"."
						] }) : null,
						status?.status === "running" && status.message ? /* @__PURE__ */ jsx("span", { children: status.message }) : null
					] }) : null,
					watching ? /* @__PURE__ */ jsx("button", {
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
					})
				]
			}),
			/* @__PURE__ */ jsx("h2", {
				style: {
					fontSize: "1.1rem",
					fontWeight: 600
				},
				children: "Indexes"
			}),
			status && status.indexes.length > 0 ? /* @__PURE__ */ jsx("ul", { children: status.indexes.map((row) => /* @__PURE__ */ jsxs("li", { children: [
				row.collection,
				" → ",
				row.indexName
			] }, `${row.collection}:${row.indexName}`)) }) : /* @__PURE__ */ jsx("p", { children: "No collection is set to sync." }),
			/* @__PURE__ */ jsx("h2", {
				style: {
					fontSize: "1.1rem",
					fontWeight: 600
				},
				children: "Syncs"
			}),
			status && status.runs.length > 0 ? /* @__PURE__ */ jsx("ol", {
				style: {
					display: "grid",
					gap: "1rem",
					margin: 0,
					padding: 0,
					listStyle: "none"
				},
				children: status.runs.map((run) => /* @__PURE__ */ jsxs("li", {
					style: {
						display: "grid",
						gap: "0.35rem"
					},
					children: [
						/* @__PURE__ */ jsxs("strong", { children: [STATUS_LABEL[run.status], run.collection ? ` · ${run.collection}` : ""] }),
						/* @__PURE__ */ jsx(SyncProgress, { run }),
						/* @__PURE__ */ jsxs("span", { children: [
							"Indexed ",
							run.indexed,
							". Failed ",
							run.failed,
							"."
						] }),
						run.message ? /* @__PURE__ */ jsx("span", { children: run.message }) : null,
						/* @__PURE__ */ jsxs("span", { children: [
							"Started ",
							run.startedAt,
							". Updated ",
							run.updatedAt,
							"."
						] })
					]
				}, run.id))
			}) : /* @__PURE__ */ jsx("p", { children: status ? "No syncs yet." : "Loading syncs…" })
		]
	});
}
const selectStyle = {
	font: "inherit",
	padding: "0.4rem 0.5rem"
};
function AnalyticsPage() {
	const [stats, setStats] = useState(null);
	const [error, setError] = useState(null);
	const [pending, setPending] = useState(false);
	const [rangeDays, setRangeDays] = useState(8);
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
			gap: "1rem",
			maxWidth: "40rem"
		},
		children: [
			/* @__PURE__ */ jsx("h1", {
				style: {
					fontSize: "1.5rem",
					fontWeight: 600
				},
				children: "Analytics"
			}),
			/* @__PURE__ */ jsx("p", { children: "Record counts use the query key. Search counts and the bars use the Analytics API key for the range below." }),
			/* @__PURE__ */ jsxs("div", {
				style: {
					display: "flex",
					gap: "0.75rem",
					flexWrap: "wrap"
				},
				children: [/* @__PURE__ */ jsxs("label", {
					style: {
						display: "grid",
						gap: "0.25rem"
					},
					children: ["Range", /* @__PURE__ */ jsxs("select", {
						value: rangeDays,
						disabled: pending,
						onChange: (event) => setRangeDays(Number(event.target.value)),
						style: selectStyle,
						children: [
							/* @__PURE__ */ jsx("option", {
								value: 8,
								children: "Last 8 days"
							}),
							/* @__PURE__ */ jsx("option", {
								value: 30,
								children: "Last 30 days"
							}),
							/* @__PURE__ */ jsx("option", {
								value: 90,
								children: "Last 90 days"
							})
						]
					})]
				}), /* @__PURE__ */ jsxs("label", {
					style: {
						display: "grid",
						gap: "0.25rem"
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
				})]
			}),
			error ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				children: error
			}) : null,
			stats && !stats.configured ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				children: stats.message
			}) : null,
			stats?.configured ? /* @__PURE__ */ jsxs(Fragment, { children: [
				region ? /* @__PURE__ */ jsxs("p", { children: [
					"Region: ",
					region,
					"."
				] }) : null,
				stats.message ? /* @__PURE__ */ jsx("p", {
					role: "alert",
					children: stats.message
				}) : null,
				stats.indexes.length > 0 ? /* @__PURE__ */ jsx("ul", {
					style: {
						display: "grid",
						gap: "1rem",
						margin: 0,
						padding: 0,
						listStyle: "none"
					},
					children: stats.indexes.map((row) => /* @__PURE__ */ jsxs("li", {
						style: {
							display: "grid",
							gap: "0.25rem"
						},
						children: [
							/* @__PURE__ */ jsx("strong", { children: row.indexName }),
							/* @__PURE__ */ jsx("span", { children: row.collections.join(", ") }),
							/* @__PURE__ */ jsx("span", { children: row.records === null ? "Records unavailable." : `${row.recordsApproximate ? "About " : ""}${row.records} records.` }),
							/* @__PURE__ */ jsx("span", { children: row.searches === null ? "Searches unavailable." : `${row.searches} searches.` }),
							row.searches === null ? null : /* @__PURE__ */ jsx(SearchDays, {
								days: row.days,
								interval: stats.interval
							}),
							row.error ? /* @__PURE__ */ jsx("span", { children: row.error }) : null
						]
					}, row.indexName))
				}) : null
			] }) : null,
			stats ? /* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: pending,
				onClick: () => void load(),
				style: actionButtonStyle("start", pending),
				children: pending ? "Loading…" : "Refresh"
			}) : /* @__PURE__ */ jsx("p", { children: "Loading stats…" })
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
