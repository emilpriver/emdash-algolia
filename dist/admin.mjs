import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { jsx, jsxs } from "react/jsx-runtime";
// src/admin.tsx
const STATUS_URL = "/_emdash/api/plugins/emdash-algolia/sync-status";
const START_URL = "/_emdash/api/plugins/emdash-algolia/sync-start";
const STOP_URL = "/_emdash/api/plugins/emdash-algolia/sync-stop";
const STATUS_LABEL = {
	running: "Running",
	done: "Complete",
	failed: "Failed",
	cancelled: "Stopped"
};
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
	const watching = status?.status === "running" || Boolean(status?.runs.some((run) => run.status === "running"));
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
		setPending(true);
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
		}
	}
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
			/* @__PURE__ */ jsx("p", { children: "Published entries in enabled collections are sent in the background. Drafts, scheduled posts, and unpublished edits stay out. This page keeps earlier syncs and checks progress every few seconds while one is running." }),
			error ? /* @__PURE__ */ jsx("p", {
				role: "alert",
				children: error
			}) : null,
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
			}) : /* @__PURE__ */ jsx("p", { children: status ? "No syncs yet." : "Loading syncs…" }),
			watching ? /* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: pending,
				onClick: () => void run(STOP_URL),
				children: "Stop sync"
			}) : /* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: pending,
				onClick: () => void run(START_URL),
				children: "Start sync"
			})
		]
	});
}
const pages = { "/sync": SyncPage };
export { SyncPage, pages };
