import { i as SearchInputError, n as AlgoliaRequestError, r as CollectionNotIndexedError, t as AlgoliaNotConfiguredError } from "./errors-C64GgxEk.mjs";
import { PluginSettingEncryptionError } from "emdash";
// src/values.ts
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isAppId(value) {
	return /^[A-Za-z0-9]{2,32}$/.test(value);
}
function isIndexName(value) {
	return /^[A-Za-z0-9_-]{1,255}$/.test(value);
}
function isCollectionSlug(value) {
	return /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(value);
}
function isObjectId(value) {
	return /^[A-Za-z0-9._:-]{1,200}$/.test(value);
}
function syncActionId(slug) {
	return `sync_${slug}`;
}
function indexActionId(slug) {
	return `index_${slug}`;
}
function truncate(value, length) {
	const compact = value.replace(/\s+/g, " ").trim();
	if (compact.length <= length) return compact;
	return `${compact.slice(0, length - 1)}…`;
}
function redact(text, secret) {
	if (!secret) return text;
	return text.split(secret).join("[redacted]");
}
// src/settings.ts
const SECRET_LIMIT = 256;
function normalizeIndexRows(value) {
	if (!Array.isArray(value)) return [];
	const rows = [];
	for (const item of value) {
		if (!isRecord(item) || typeof item.collection !== "string") continue;
		if (!isCollectionSlug(item.collection)) continue;
		const indexName = typeof item.indexName === "string" ? item.indexName.trim() : "";
		if (indexName !== "" && !isIndexName(indexName)) continue;
		rows.push({
			collection: item.collection,
			indexName,
			enabled: item.enabled === true && isIndexName(indexName)
		});
	}
	return rows;
}
function credentialsFromSettings(values) {
	const appId = typeof values.appId === "string" ? values.appId.trim() : "";
	if (!isAppId(appId)) return null;
	return {
		appId,
		writeApiKey: typeof values.writeApiKey === "string" ? values.writeApiKey : "",
		queryApiKey: typeof values.queryApiKey === "string" ? values.queryApiKey : "",
		indexes: normalizeIndexRows(values.indexes)
	};
}
function configFromSettings(values) {
	const config = credentialsFromSettings(values);
	if (!config || config.writeApiKey.length === 0) return null;
	return config;
}
function searchConfigFromSettings(values) {
	const config = credentialsFromSettings(values);
	if (!config || config.queryApiKey.length === 0) return null;
	return config;
}
function snapshotFromSettings(values) {
	const appId = typeof values.appId === "string" ? values.appId.trim() : "";
	return {
		appId: isAppId(appId) ? appId : "",
		writeKeySet: typeof values.writeApiKey === "string" && values.writeApiKey.length > 0,
		queryKeySet: typeof values.queryApiKey === "string" && values.queryApiKey.length > 0,
		analyticsKeySet: typeof values.analyticsApiKey === "string" && values.analyticsApiKey.length > 0,
		analyticsRegion: values.analyticsRegion === "de" ? "de" : "us",
		indexes: normalizeIndexRows(values.indexes)
	};
}
async function readSettings(store) {
	const [appId, writeApiKey, queryApiKey, analyticsApiKey, analyticsRegion, indexes] = await Promise.all([
		store.get("appId"),
		store.get("writeApiKey"),
		store.get("queryApiKey"),
		store.get("analyticsApiKey"),
		store.get("analyticsRegion"),
		store.get("indexes")
	]);
	return {
		appId: appId ?? void 0,
		writeApiKey: writeApiKey ?? void 0,
		queryApiKey: queryApiKey ?? void 0,
		analyticsApiKey: analyticsApiKey ?? void 0,
		analyticsRegion: analyticsRegion ?? void 0,
		indexes: indexes ?? void 0
	};
}
function indexFor(config, collection) {
	return config.indexes.find((item) => item.collection === collection && item.enabled)?.indexName ?? null;
}
function submittedSecret(value) {
	if (typeof value !== "string") return void 0;
	const trimmed = value.trim();
	if (!trimmed) return void 0;
	return trimmed;
}
async function applySettings(store, collections, values) {
	const appId = typeof values.app_id === "string" ? values.app_id.trim() : "";
	if (appId !== "" && !isAppId(appId)) return {
		ok: false,
		message: "Application ID must contain only letters and numbers."
	};
	const writeApiKey = submittedSecret(values.write_api_key);
	const queryApiKey = submittedSecret(values.query_api_key);
	const analyticsApiKey = submittedSecret(values.analytics_api_key);
	if (writeApiKey && writeApiKey.length > SECRET_LIMIT || queryApiKey && queryApiKey.length > SECRET_LIMIT || analyticsApiKey && analyticsApiKey.length > SECRET_LIMIT) return {
		ok: false,
		message: "API keys must be 256 characters or fewer."
	};
	const previous = normalizeIndexRows(await store.get("indexes"));
	const problems = [];
	const indexes = [];
	for (const collection of collections) {
		if (!isCollectionSlug(collection)) continue;
		const enabled = values[`sync_${collection}`] === true;
		const submittedName = values[`index_${collection}`];
		const submitted = typeof submittedName === "string" ? submittedName.trim() : "";
		const prior = previous.find((row) => row.collection === collection);
		if (enabled && submitted === "") {
			problems.push(`${collection} needs an index name`);
			indexes.push({
				collection,
				indexName: "",
				enabled: false
			});
			continue;
		}
		if (submitted !== "" && !isIndexName(submitted)) {
			problems.push(`${collection} has an invalid index name`);
			indexes.push({
				collection,
				indexName: prior?.indexName ?? "",
				enabled: false
			});
			continue;
		}
		indexes.push({
			collection,
			indexName: submitted,
			enabled: enabled && isIndexName(submitted)
		});
	}
	try {
		if (writeApiKey) await store.set("writeApiKey", writeApiKey);
		if (queryApiKey) await store.set("queryApiKey", queryApiKey);
		if (analyticsApiKey) await store.set("analyticsApiKey", analyticsApiKey);
		if (values.analytics_region === "us" || values.analytics_region === "de") await store.set("analyticsRegion", values.analytics_region);
	} catch (error) {
		if (error instanceof PluginSettingEncryptionError) return {
			ok: false,
			message: "Set EMDASH_ENCRYPTION_KEY before saving API keys."
		};
		throw error;
	}
	if (appId === "") await store.delete("appId");
	else await store.set("appId", appId);
	await store.set("indexes", indexes);
	if (problems.length > 0) return {
		ok: false,
		message: `Saved credentials. ${problems.join(". ")}.`
	};
	return {
		ok: true,
		message: "Settings saved."
	};
}
// src/constants.ts
const PLUGIN_ID = "emdash-algolia";
const PLUGIN_VERSION = "0.1.0";
const ENTRYPOINT = "emdash-algolia";
const SETTINGS_PAGE = "/settings";
const SYNC_PAGE = "/sync";
const ANALYTICS_PAGE = "/analytics";
const SYNC_STATE_KEY = "state:sync";
const SYNC_HISTORY_KEY = "state:sync:history";
const SYNC_LOCK_KEY = "state:sync:lock";
const SYNC_TASK = "sync";
const SYNC_CONTINUE_A = "sync-a";
const SYNC_CONTINUE_B = "sync-b";
const SYNC_BUDGET_MS = 12e3;
const SYNC_START_BUDGET_MS = 3e3;
const SYNC_LOCK_MS = 2e4;
const ADMIN_ENTRY = "emdash-algolia/admin";
const SYNC_TIMEOUT_MS = 15e3;
const TEXT_FIELD_TYPES = /* @__PURE__ */ new Set([
	"string",
	"text",
	"portableText"
]);
// src/algolia.ts
const RETRIEVED = [
	"objectID",
	"title",
	"slug",
	"url",
	"locale",
	"updatedAt",
	"collection",
	"excerpt"
];
function createAlgoliaClient(appId, apiKey, fetchImpl) {
	if (!isAppId(appId)) throw new SearchInputError("Application ID must contain only letters and numbers.");
	const writeOrigin = `https://${appId}.algolia.net`;
	const searchOrigin = `https://${appId}-dsn.algolia.net`;
	const send = async (origin, path, init) => {
		const response = await fetchImpl(`${origin}${path}`, {
			...init,
			redirect: "manual",
			headers: {
				"content-type": "application/json",
				"x-algolia-application-id": appId,
				"x-algolia-api-key": apiKey
			}
		});
		if (response.status >= 300 && response.status < 400) {
			await response.body?.cancel().catch(() => void 0);
			throw new AlgoliaRequestError(response.status, `Algolia responded with HTTP ${response.status}.`);
		}
		if (!response.ok) {
			const body = redact(await response.text(), apiKey).slice(0, 180);
			throw new AlgoliaRequestError(response.status, body ? `Algolia responded with HTTP ${response.status}: ${body}` : `Algolia responded with HTTP ${response.status}.`);
		}
		return response;
	};
	const request = async (indexName, objectID, init) => {
		if (!isIndexName(indexName)) throw new SearchInputError("Algolia index name is invalid.");
		const path = `/1/indexes/${encodeURIComponent(indexName)}/${encodeURIComponent(objectID)}`;
		return send(writeOrigin, path, init);
	};
	return {
		async saveObject(indexName, record) {
			await (await request(indexName, record.objectID, {
				method: "PUT",
				body: JSON.stringify(record)
			})).arrayBuffer();
		},
		async saveObjects(indexName, records) {
			if (records.length === 0) return;
			if (!isIndexName(indexName)) throw new SearchInputError("Algolia index name is invalid.");
			await (await send(writeOrigin, `/1/indexes/${encodeURIComponent(indexName)}/batch`, {
				method: "POST",
				body: JSON.stringify({ requests: records.map((record) => ({
					action: "updateObject",
					body: record
				})) })
			})).arrayBuffer();
		},
		async deleteObject(indexName, objectID) {
			await (await request(indexName, objectID, { method: "DELETE" })).arrayBuffer();
		},
		async hasObject(indexName, objectID) {
			if (!isIndexName(indexName)) throw new SearchInputError("Algolia index name is invalid.");
			if (!isObjectId(objectID)) throw new SearchInputError("Algolia object id is invalid.");
			const response = await fetchImpl(`${searchOrigin}/1/indexes/${encodeURIComponent(indexName)}/${encodeURIComponent(objectID)}`, {
				method: "GET",
				redirect: "manual",
				headers: {
					accept: "application/json",
					"x-algolia-application-id": appId,
					"x-algolia-api-key": apiKey
				}
			});
			if (response.status === 404) {
				await response.body?.cancel().catch(() => void 0);
				return false;
			}
			if (response.status >= 300 && response.status < 400) {
				await response.body?.cancel().catch(() => void 0);
				throw new AlgoliaRequestError(response.status, `Algolia responded with HTTP ${response.status}.`);
			}
			if (!response.ok) {
				const body = redact(await response.text(), apiKey).slice(0, 180);
				throw new AlgoliaRequestError(response.status, body ? `Algolia responded with HTTP ${response.status}: ${body}` : `Algolia responded with HTTP ${response.status}.`);
			}
			await response.body?.cancel().catch(() => void 0);
			return true;
		},
		async search(indexName, body) {
			if (!isIndexName(indexName)) throw new SearchInputError("Algolia index name is invalid.");
			return (await send(searchOrigin, `/1/indexes/${encodeURIComponent(indexName)}/query`, {
				method: "POST",
				body: JSON.stringify(body)
			})).json();
		}
	};
}
function normalizeSearchQuery(input) {
	if (typeof input.collection !== "string" || input.collection.trim() === "") throw new SearchInputError("collection is required.");
	if (typeof input.query !== "string" || input.query.length > 512) throw new SearchInputError(`query must be a string of at most 512 characters.`);
	const page = input.page ?? 0;
	if (!Number.isInteger(page) || page < 0 || page > 100) throw new SearchInputError(`page must be an integer from 0 to 100.`);
	const hitsPerPage = input.hitsPerPage ?? 10;
	if (!Number.isInteger(hitsPerPage) || hitsPerPage < 1 || hitsPerPage > 20) throw new SearchInputError(`hitsPerPage must be an integer from 1 to 20.`);
	return {
		collection: input.collection.trim(),
		query: input.query,
		page,
		hitsPerPage
	};
}
function stringOrNull(value) {
	return typeof value === "string" ? value : null;
}
function hitFrom(value, fallbackCollection) {
	if (!isRecord(value) || typeof value.objectID !== "string") return null;
	return {
		objectID: value.objectID,
		title: typeof value.title === "string" ? value.title : "",
		slug: typeof value.slug === "string" ? value.slug : "",
		url: stringOrNull(value.url),
		locale: stringOrNull(value.locale),
		updatedAt: stringOrNull(value.updatedAt),
		collection: typeof value.collection === "string" ? value.collection : fallbackCollection,
		excerpt: typeof value.excerpt === "string" ? value.excerpt : ""
	};
}
function count(value, fallback) {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}
async function runSearch(config, input, fetchImpl) {
	const query = normalizeSearchQuery(input);
	const indexName = indexFor(config, query.collection);
	if (!indexName) throw new CollectionNotIndexedError(query.collection);
	if (config.queryApiKey.length === 0) throw new AlgoliaNotConfiguredError();
	const payload = await createAlgoliaClient(config.appId, config.queryApiKey, fetchImpl).search(indexName, {
		query: query.query,
		page: query.page,
		hitsPerPage: query.hitsPerPage,
		attributesToRetrieve: RETRIEVED,
		attributesToHighlight: []
	});
	const body = isRecord(payload) ? payload : {};
	const hits = Array.isArray(body.hits) ? body.hits.flatMap((hit) => {
		const parsed = hitFrom(hit, query.collection);
		return parsed ? [parsed] : [];
	}) : [];
	return {
		hits,
		nbHits: count(body.nbHits, hits.length),
		page: count(body.page, query.page),
		hitsPerPage: count(body.hitsPerPage, query.hitsPerPage),
		nbPages: count(body.nbPages, hits.length > 0 ? 1 : 0)
	};
}
export { isObjectId as A, configFromSettings as C, snapshotFromSettings as D, searchConfigFromSettings as E, redact as M, syncActionId as N, indexActionId as O, truncate as P, applySettings as S, readSettings as T, SYNC_START_BUDGET_MS as _, ANALYTICS_PAGE as a, SYNC_TIMEOUT_MS as b, PLUGIN_VERSION as c, SYNC_CONTINUE_A as d, SYNC_CONTINUE_B as f, SYNC_PAGE as g, SYNC_LOCK_MS as h, ADMIN_ENTRY as i, isRecord as j, isCollectionSlug as k, SETTINGS_PAGE as l, SYNC_LOCK_KEY as m, normalizeSearchQuery as n, ENTRYPOINT as o, SYNC_HISTORY_KEY as p, runSearch as r, PLUGIN_ID as s, createAlgoliaClient as t, SYNC_BUDGET_MS as u, SYNC_STATE_KEY as v, normalizeIndexRows as w, TEXT_FIELD_TYPES as x, SYNC_TASK as y };
