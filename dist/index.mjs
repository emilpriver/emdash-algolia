import { definePlugin, extractSearchableFields } from "emdash";
import { a as configFromSettings, c as searchConfigFromSettings, d as isCollectionSlug, f as isObjectId, g as truncate, h as syncActionId, i as applySettings, l as snapshotFromSettings, m as redact, o as normalizeIndexRows, p as isRecord, r as runSearch, s as readSettings, t as createAlgoliaClient, u as indexActionId } from "./algolia-BP1RiUd3.mjs";
import { _ as SYNC_TIMEOUT_MS, a as PLUGIN_VERSION, c as SYNC_CONTINUE_A, d as SYNC_LOCK_KEY, g as SYNC_TASK, h as SYNC_STATE_KEY, i as PLUGIN_ID, l as SYNC_CONTINUE_B, m as SYNC_START_BUDGET_MS, n as ANALYTICS_PAGE, p as SYNC_PAGE, r as ENTRYPOINT, s as SYNC_BUDGET_MS, t as ADMIN_ENTRY, u as SYNC_HISTORY_KEY, v as TEXT_FIELD_TYPES } from "./constants-D4oL4LCn.mjs";
import { i as SearchInputError, n as AlgoliaRequestError, r as CollectionNotIndexedError, t as AlgoliaNotConfiguredError } from "./errors-C64GgxEk.mjs";
import { t as ANALYTICS_RANGES } from "./analytics-types-BFibF0Is.mjs";
// node_modules/.pnpm/@emdash-cms+blocks@1.7.0_@date-fns+tz@1.5.0_@types+react@19.2.7_date-fns@4.4.0_react-do_6b0c2c2b5d21151d2a8f30b64c9c1452/node_modules/@emdash-cms/blocks/dist/validation-b8QDNuBx.js
function header(text, opts) {
	return {
		type: "header",
		text,
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function section(text, opts) {
	return {
		type: "section",
		text,
		...opts?.accessory !== void 0 && { accessory: opts.accessory },
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function divider(opts) {
	return {
		type: "divider",
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function fieldsBlock(fields, opts) {
	return {
		type: "fields",
		fields,
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function table(opts) {
	return {
		type: "table",
		columns: opts.columns,
		rows: opts.rows,
		page_action_id: opts.pageActionId,
		...opts.nextCursor !== void 0 && { next_cursor: opts.nextCursor },
		...opts.emptyText !== void 0 && { empty_text: opts.emptyText },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function actionsBlock(elements, opts) {
	return {
		type: "actions",
		elements,
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function stats(items, opts) {
	return {
		type: "stats",
		items,
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function form(opts) {
	return {
		type: "form",
		fields: opts.fields,
		submit: {
			label: opts.submit.label,
			action_id: opts.submit.actionId
		},
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function image(opts) {
	return {
		type: "image",
		url: opts.url,
		alt: opts.alt,
		...opts.title !== void 0 && { title: opts.title },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function context(text, opts) {
	return {
		type: "context",
		text,
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function columnsBlock(columns, opts) {
	return {
		type: "columns",
		columns,
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function bannerBlock(opts) {
	return {
		type: "banner",
		...opts.title !== void 0 && { title: opts.title },
		...opts.description !== void 0 && { description: opts.description },
		...opts.variant !== void 0 && { variant: opts.variant },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function textInput(actionId, label, opts) {
	return {
		type: "text_input",
		action_id: actionId,
		label,
		...opts?.placeholder !== void 0 && { placeholder: opts.placeholder },
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue },
		...opts?.multiline !== void 0 && { multiline: opts.multiline }
	};
}
function link(label, target, opts) {
	return {
		type: "link",
		label,
		target,
		...opts?.appearance !== void 0 && { appearance: opts.appearance }
	};
}
function menu(actionId, label, items, opts) {
	return {
		type: "menu",
		action_id: actionId,
		label,
		items,
		...opts?.style !== void 0 && { style: opts.style }
	};
}
function numberInput(actionId, label, opts) {
	return {
		type: "number_input",
		action_id: actionId,
		label,
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue },
		...opts?.min !== void 0 && { min: opts.min },
		...opts?.max !== void 0 && { max: opts.max }
	};
}
function select(actionId, label, options, opts) {
	return {
		type: "select",
		action_id: actionId,
		label,
		options,
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue }
	};
}
function toggle(actionId, label, opts) {
	return {
		type: "toggle",
		action_id: actionId,
		label,
		...opts?.description !== void 0 && { description: opts.description },
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue }
	};
}
function button(actionId, label, opts) {
	return {
		type: "button",
		action_id: actionId,
		label,
		...opts?.style !== void 0 && { style: opts.style },
		...opts?.value !== void 0 && { value: opts.value },
		...opts?.confirm !== void 0 && { confirm: opts.confirm }
	};
}
function secretInput(actionId, label, opts) {
	return {
		type: "secret_input",
		action_id: actionId,
		label,
		...opts?.placeholder !== void 0 && { placeholder: opts.placeholder },
		...opts?.hasValue !== void 0 && { has_value: opts.hasValue }
	};
}
function checkbox(actionId, label, options, opts) {
	return {
		type: "checkbox",
		action_id: actionId,
		label,
		options,
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue }
	};
}
function dateInput(actionId, label, opts) {
	return {
		type: "date_input",
		action_id: actionId,
		label,
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue },
		...opts?.placeholder !== void 0 && { placeholder: opts.placeholder }
	};
}
function combobox(actionId, label, options, opts) {
	return {
		type: "combobox",
		action_id: actionId,
		label,
		options,
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue },
		...opts?.placeholder !== void 0 && { placeholder: opts.placeholder }
	};
}
function radio(actionId, label, options, opts) {
	return {
		type: "radio",
		action_id: actionId,
		label,
		options,
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue }
	};
}
function repeater(actionId, label, fields, opts) {
	return {
		type: "repeater",
		action_id: actionId,
		label,
		fields,
		...opts?.itemLabel !== void 0 && { item_label: opts.itemLabel },
		...opts?.minItems !== void 0 && { min_items: opts.minItems },
		...opts?.maxItems !== void 0 && { max_items: opts.maxItems },
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue }
	};
}
function mediaPicker(actionId, label, opts) {
	return {
		type: "media_picker",
		action_id: actionId,
		label,
		...opts?.mimeTypeFilter !== void 0 && { mime_type_filter: opts.mimeTypeFilter },
		...opts?.initialValue !== void 0 && { initial_value: opts.initialValue },
		...opts?.placeholder !== void 0 && { placeholder: opts.placeholder }
	};
}
function timeseriesChart(opts) {
	return {
		type: "chart",
		config: {
			chart_type: "timeseries",
			series: opts.series,
			...opts.style !== void 0 && { style: opts.style },
			...opts.xAxisName !== void 0 && { x_axis_name: opts.xAxisName },
			...opts.yAxisName !== void 0 && { y_axis_name: opts.yAxisName },
			...opts.height !== void 0 && { height: opts.height },
			...opts.gradient !== void 0 && { gradient: opts.gradient }
		},
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function customChart(opts) {
	return {
		type: "chart",
		config: {
			chart_type: "custom",
			options: opts.options,
			...opts.height !== void 0 && { height: opts.height }
		},
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function meter(opts) {
	return {
		type: "meter",
		label: opts.label,
		value: opts.value,
		...opts.max !== void 0 && { max: opts.max },
		...opts.min !== void 0 && { min: opts.min },
		...opts.customValue !== void 0 && { custom_value: opts.customValue },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function codeBlock(opts) {
	return {
		type: "code",
		code: opts.code,
		...opts.language !== void 0 && { language: opts.language },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function tabBlock(panels, opts) {
	return {
		type: "tab",
		panels,
		...opts?.defaultTab !== void 0 && { default_tab: opts.defaultTab },
		...opts?.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function empty(opts) {
	return {
		type: "empty",
		title: opts.title,
		...opts.description !== void 0 && { description: opts.description },
		...opts.commandLine !== void 0 && { command_line: opts.commandLine },
		...opts.size !== void 0 && { size: opts.size },
		...opts.actions !== void 0 && { actions: opts.actions },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
function accordion(opts) {
	return {
		type: "accordion",
		label: opts.label,
		blocks: opts.blocks,
		...opts.defaultOpen !== void 0 && { default_open: opts.defaultOpen },
		...opts.blockId !== void 0 && { block_id: opts.blockId }
	};
}
const blocks = {
	header,
	section,
	divider,
	fields: fieldsBlock,
	table,
	actions: actionsBlock,
	stats,
	form,
	image,
	context,
	columns: columnsBlock,
	timeseriesChart,
	customChart,
	banner: bannerBlock,
	meter,
	code: codeBlock,
	tab: tabBlock,
	empty,
	accordion
};
const elements = {
	textInput,
	numberInput,
	select,
	toggle,
	button,
	link,
	menu,
	secretInput,
	checkbox,
	combobox,
	dateInput,
	radio,
	repeater,
	mediaPicker
};
new TextEncoder();
// src/queue.ts
let bindingName = null;
function requireQueueName(options) {
	const queue = options?.queue;
	if (typeof queue !== "string" || queue.trim() === "") throw new Error("emdashAlgolia requires a queue name");
	return queue.trim();
}
function configureQueue(name) {
	bindingName = name;
}
async function loadEnv() {
	try {
		const { env } = await import("./queue-env.mjs");
		if (!env || typeof env !== "object") return null;
		return env;
	} catch {
		return null;
	}
}
async function readIndexQueue() {
	if (!bindingName) return null;
	const env = await loadEnv();
	if (!env) return null;
	const value = env[bindingName];
	if (!value || typeof value !== "object") return null;
	if (typeof value.sendBatch !== "function") return null;
	return value;
}
async function sendIndexMessage(message) {
	const queue = await readIndexQueue();
	if (!queue) return "absent";
	await queue.sendBatch([{ body: message }]);
	return "sent";
}
// src/record.ts
const COVER_FIELD_PRIORITY = [
	"featured_image",
	"cover_image",
	"cover",
	"cover_url",
	"featuredImage",
	"coverImage",
	"image"
];
const INTERNAL_MEDIA_PREFIX = "/_emdash/api/media/file/";
const ABSOLUTE_URL_RE = /^https?:\/\//i;
const TRAILING_SLASHES_RE = /\/+$/;
function baseOriginOf(siteUrl, publicUrl) {
	const site = typeof siteUrl === "string" ? siteUrl.trim().replace(TRAILING_SLASHES_RE, "") : "";
	if (site && ABSOLUTE_URL_RE.test(site)) return site;
	if (typeof publicUrl === "string" && ABSOLUTE_URL_RE.test(publicUrl)) try {
		return new URL(publicUrl).origin;
	} catch {
		return null;
	}
	return null;
}
function resolveImageHref(raw, origin) {
	const trimmed = raw.trim();
	if (!trimmed) return null;
	if (ABSOLUTE_URL_RE.test(trimmed)) return trimmed;
	if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return origin ? `${origin}${trimmed}` : trimmed;
	return null;
}
function mediaFilePath(rawKey) {
	const key = rawKey.trim();
	if (!key) return null;
	const segments = key.split("/");
	if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) return `${INTERNAL_MEDIA_PREFIX}${encodeURIComponent(key)}`;
	return `${INTERNAL_MEDIA_PREFIX}${segments.map(encodeURIComponent).join("/")}`;
}
function imageUrlFromValue(value, origin) {
	if (typeof value === "string") return resolveImageHref(value, origin);
	if (!isRecord(value)) return null;
	if (typeof value.src === "string") {
		const resolved = resolveImageHref(value.src, origin);
		if (resolved) return resolved;
	}
	if (typeof value.url === "string") {
		const resolved = resolveImageHref(value.url, origin);
		if (resolved) return resolved;
	}
	const storageKey = (isRecord(value.meta) && typeof value.meta.storageKey === "string" ? value.meta.storageKey : null) ?? (typeof value.storageKey === "string" ? value.storageKey : null);
	if (storageKey) {
		const path = mediaFilePath(storageKey);
		if (path) return resolveImageHref(path, origin);
	}
	if (typeof value.id === "string" && value.id.trim()) {
		const id = value.id.trim();
		if (typeof value.filename === "string" && value.filename.trim()) return resolveImageHref(`/_emdash/api/media/asset/${encodeURIComponent(id)}/${encodeURIComponent(value.filename.trim())}`, origin);
		const path = mediaFilePath(id);
		if (path) return resolveImageHref(path, origin);
	}
	return null;
}
function coverUrlOf(data, coverFields, origin) {
	for (const field of coverFields) {
		const resolved = imageUrlFromValue(data[field], origin);
		if (resolved) return resolved;
	}
	return null;
}
function entryFromContent(content) {
	if (typeof content.id !== "string" || !isObjectId(content.id)) return null;
	return {
		id: content.id,
		slug: typeof content.slug === "string" ? content.slug : null,
		locale: typeof content.locale === "string" ? content.locale : null,
		updatedAt: typeof content.updatedAt === "string" ? content.updatedAt : null,
		data: isRecord(content.data) ? content.data : {}
	};
}
function fieldsFor(schema) {
	const titleField = schema?.titleField || "title";
	const schemaFields = schema?.fields ?? [];
	const bodyFields = schemaFields.filter((field) => field.slug !== titleField && TEXT_FIELD_TYPES.has(field.type)).map((field) => field.slug);
	if (!schema) return {
		titleField,
		bodyFields,
		coverFields: [...COVER_FIELD_PRIORITY]
	};
	const imageSlugs = schemaFields.filter((field) => field.type === "image").map((field) => field.slug);
	const coverFields = [];
	for (const preferred of COVER_FIELD_PRIORITY) if (imageSlugs.includes(preferred)) coverFields.push(preferred);
	if (!coverFields.includes("cover_url") && schemaFields.some((field) => field.slug === "cover_url" && (field.type === "url" || field.type === "string"))) coverFields.push("cover_url");
	for (const slug of imageSlugs) if (!coverFields.includes(slug)) coverFields.push(slug);
	return {
		titleField,
		bodyFields,
		coverFields
	};
}
function buildRecord(entry, collection, url, fields, siteUrl) {
	const extracted = extractSearchableFields(entry.data, [fields.titleField, ...fields.bodyFields]);
	const title = truncate(extracted[fields.titleField] ?? "", 300) || entry.slug || entry.id;
	const excerpt = truncate(fields.bodyFields.map((field) => extracted[field] ?? "").filter((value) => value.trim().length > 0).join("\n\n"), 500);
	const coverUrl = coverUrlOf(entry.data, fields.coverFields ?? COVER_FIELD_PRIORITY, baseOriginOf(siteUrl, url));
	return {
		objectID: entry.id,
		title,
		slug: entry.slug ?? "",
		url,
		locale: entry.locale,
		updatedAt: entry.updatedAt,
		collection,
		excerpt,
		...coverUrl ? { cover_url: coverUrl } : {}
	};
}
// src/indexing.ts
async function openClient(ctx, collection) {
	try {
		if (collection) {
			if (!normalizeIndexRows(await ctx.settings.get("indexes")).some((row) => row.collection === collection && row.enabled)) return null;
		}
		const config = configFromSettings(await readSettings(ctx.settings));
		if (!config) {
			ctx.log.warn("Algolia is not configured");
			return null;
		}
		if (!ctx.http) {
			ctx.log.warn("Algolia network access is unavailable");
			return null;
		}
		return {
			config,
			client: createAlgoliaClient(config.appId, config.writeApiKey, (url, init) => ctx.http.fetch(url, init))
		};
	} catch (error) {
		ctx.log.warn("Algolia settings could not be read", { error: errorName$1(error) });
		return null;
	}
}
function errorName$1(error) {
	return error instanceof Error ? error.name : "Error";
}
async function publicUrl(ctx, collection, id) {
	if (!ctx.content?.getPublicUrl) return null;
	return ctx.content.getPublicUrl(collection, id);
}
async function schemaFor(ctx, collection) {
	if (!ctx.schema) return null;
	return ctx.schema.getCollection(collection);
}
async function entryRecord(ctx, collection, content) {
	const entry = entryFromContent(content);
	if (!entry) {
		ctx.log.warn("Algolia skipped an entry without a usable id", { collection });
		return null;
	}
	return buildRecord(entry, collection, await publicUrl(ctx, collection, entry.id), fieldsFor(await schemaFor(ctx, collection)), ctx.site?.url ?? null);
}
async function saveEntry(ctx, client, indexName, collection, content) {
	const record = await entryRecord(ctx, collection, content);
	if (!record) return;
	await client.saveObject(indexName, record);
}
async function upsert(ctx, collection, content) {
	const opened = await openClient(ctx, collection);
	if (!opened) return;
	const indexName = opened.config.indexes.find((row) => row.collection === collection && row.enabled)?.indexName;
	if (!indexName) return;
	try {
		await saveEntry(ctx, opened.client, indexName, collection, content);
	} catch (error) {
		ctx.log.warn("Algolia index update failed", {
			collection,
			status: error instanceof Error && "status" in error ? error.status : void 0,
			error: errorName$1(error)
		});
	}
}
async function remove(ctx, collection, id) {
	const opened = await openClient(ctx, collection);
	if (!opened) return;
	const indexName = opened.config.indexes.find((row) => row.collection === collection && row.enabled)?.indexName;
	if (!indexName) return;
	try {
		await opened.client.deleteObject(indexName, id);
	} catch (error) {
		ctx.log.warn("Algolia index delete failed", {
			collection,
			status: error instanceof Error && "status" in error ? error.status : void 0,
			error: errorName$1(error)
		});
	}
}
function idOf(content) {
	return typeof content.id === "string" ? content.id : null;
}
function publishedContent(content) {
	if (content.status !== "published") return null;
	return content;
}
function savedContentForIndex(content) {
	const published = publishedContent(content);
	if (!published || isRecord(content.liveData)) return null;
	return published;
}
async function handOff(ctx, collection, ids, runId, chunkId) {
	if (!await readIndexQueue()) return false;
	if (!ids.every((id) => isObjectId(id))) return false;
	if (!normalizeIndexRows(await ctx.settings.get("indexes")).some((row) => row.collection === collection && row.enabled)) return false;
	try {
		return await sendIndexMessage({
			collection,
			ids,
			runId,
			chunkId
		}) === "sent";
	} catch (error) {
		ctx.log.warn("Algolia queue send failed", { error: errorName$1(error) });
		return false;
	}
}
async function publishOrQueue(ctx, collection, content) {
	const id = idOf(content);
	if (id && await handOff(ctx, collection, [id], null, id)) return;
	await upsert(ctx, collection, content);
}
async function removeOrQueue(ctx, collection, id) {
	if (await handOff(ctx, collection, [id], null, id)) return;
	await remove(ctx, collection, id);
}
function createHooks() {
	return {
		"content:afterPublish": {
			timeout: SYNC_TIMEOUT_MS,
			handler: async (event, ctx) => {
				const content = publishedContent(event.content);
				if (!content) return;
				await publishOrQueue(ctx, event.collection, content);
			}
		},
		"content:afterSave": {
			timeout: SYNC_TIMEOUT_MS,
			handler: async (event, ctx) => {
				const content = savedContentForIndex(event.content);
				if (!content) return;
				await publishOrQueue(ctx, event.collection, content);
			}
		},
		"content:afterUnpublish": {
			timeout: SYNC_TIMEOUT_MS,
			handler: async (event, ctx) => {
				const id = idOf(event.content);
				if (!id) return;
				await removeOrQueue(ctx, event.collection, id);
			}
		},
		"content:afterDelete": {
			timeout: SYNC_TIMEOUT_MS,
			handler: (event, ctx) => removeOrQueue(ctx, event.collection, event.id)
		}
	};
}
async function reconcileIds(ctx, collection, ids) {
	const opened = await openClient(ctx, collection);
	if (!opened || !ctx.content) throw new Error("Algolia reconcile is not configured");
	const indexName = opened.config.indexes.find((row) => row.collection === collection && row.enabled)?.indexName;
	if (!indexName) throw new Error("Algolia reconcile is not configured");
	const records = [];
	const deletions = [];
	let failed = 0;
	for (const id of ids) {
		const item = await ctx.content.get(collection, id);
		if (!item || item.status !== "published") {
			deletions.push(id);
			continue;
		}
		const record = await entryRecord(ctx, collection, item);
		if (!record) failed += 1;
		else records.push(record);
	}
	if (records.length > 0) await opened.client.saveObjects(indexName, records);
	for (const id of deletions) try {
		await opened.client.deleteObject(indexName, id);
	} catch (error) {
		if (error instanceof AlgoliaRequestError && error.status === 404) continue;
		throw error;
	}
	return {
		indexed: records.length + deletions.length,
		failed
	};
}
async function indexNextPage(ctx, progress) {
	const opened = await openClient(ctx);
	if (!opened || !ctx.content) return {
		kind: "blocked",
		clearState: false
	};
	const targets = opened.config.indexes.filter((row) => row.enabled);
	if (targets.length === 0) return {
		kind: "blocked",
		clearState: true
	};
	let index = 0;
	if (progress?.collection) {
		index = targets.findIndex((row) => row.collection === progress.collection);
		if (index < 0) index = 0;
	}
	const target = targets[index];
	const cursor = progress?.collection === target.collection ? progress.cursor ?? void 0 : void 0;
	let page;
	try {
		page = await ctx.content.list(target.collection, {
			where: { status: "published" },
			limit: 20,
			cursor
		});
	} catch (error) {
		ctx.log.warn("Algolia reindex could not read entries", {
			collection: target.collection,
			error: errorName$1(error)
		});
		return {
			kind: "list-error",
			collection: target.collection
		};
	}
	const records = [];
	let failed = 0;
	for (const item of page.items) {
		if (item.status !== "published") continue;
		try {
			const record = await entryRecord(ctx, target.collection, item);
			if (record) records.push(record);
		} catch (error) {
			failed += 1;
			ctx.log.warn("Algolia reindex failed for an entry", {
				collection: target.collection,
				error: errorName$1(error)
			});
		}
	}
	let indexed = 0;
	if (records.length > 0) try {
		await opened.client.saveObjects(target.indexName, records);
		indexed = records.length;
	} catch (error) {
		ctx.log.warn("Algolia reindex batch failed", {
			collection: target.collection,
			error: errorName$1(error)
		});
		for (const record of records) try {
			await opened.client.saveObject(target.indexName, record);
			indexed += 1;
		} catch (itemError) {
			failed += 1;
			ctx.log.warn("Algolia reindex failed for an entry", {
				collection: target.collection,
				error: errorName$1(itemError)
			});
		}
	}
	if (page.hasMore) {
		if (!page.cursor) {
			ctx.log.warn("Algolia reindex stopped because the next page had no cursor", { collection: target.collection });
			return {
				kind: "page",
				indexed,
				failed,
				collection: target.collection,
				next: null,
				cursorMissing: true
			};
		}
		return {
			kind: "page",
			indexed,
			failed,
			collection: target.collection,
			next: {
				collection: target.collection,
				cursor: page.cursor
			},
			cursorMissing: false
		};
	}
	const next = targets[index + 1];
	return {
		kind: "page",
		indexed,
		failed,
		collection: target.collection,
		next: next ? {
			collection: next.collection,
			cursor: null
		} : null,
		cursorMissing: false
	};
}
async function listPublishedIds(ctx, progress) {
	const opened = await openClient(ctx);
	if (!opened || !ctx.content) return {
		kind: "blocked",
		clearState: false
	};
	const targets = opened.config.indexes.filter((row) => row.enabled);
	if (targets.length === 0) return {
		kind: "blocked",
		clearState: true
	};
	let index = 0;
	if (progress?.collection) {
		index = targets.findIndex((row) => row.collection === progress.collection);
		if (index < 0) index = 0;
	}
	const target = targets[index];
	const cursor = progress?.collection === target.collection ? progress.cursor ?? void 0 : void 0;
	let page;
	try {
		page = await ctx.content.list(target.collection, {
			where: { status: "published" },
			limit: 20,
			cursor
		});
	} catch (error) {
		ctx.log.warn("Algolia reindex could not read entries", {
			collection: target.collection,
			error: errorName$1(error)
		});
		return {
			kind: "list-error",
			collection: target.collection
		};
	}
	const ids = [];
	for (const item of page.items) {
		if (item.status !== "published" || !isObjectId(item.id)) continue;
		ids.push(item.id);
	}
	if (page.hasMore) {
		if (!page.cursor) {
			ctx.log.warn("Algolia reindex stopped because the next page had no cursor", { collection: target.collection });
			return {
				kind: "page",
				ids,
				collection: target.collection,
				next: null,
				cursorMissing: true
			};
		}
		return {
			kind: "page",
			ids,
			collection: target.collection,
			next: {
				collection: target.collection,
				cursor: page.cursor
			},
			cursorMissing: false
		};
	}
	const nextTarget = targets[index + 1];
	return {
		kind: "page",
		ids,
		collection: target.collection,
		next: nextTarget ? {
			collection: nextTarget.collection,
			cursor: null
		} : null,
		cursorMissing: false
	};
}
function fetchFromContext(ctx) {
	if (!ctx.http) return null;
	return (url, init) => ctx.http.fetch(url, init);
}
// src/admin.ts
function parseInteraction(input) {
	if (!isRecord(input) || typeof input.type !== "string") return null;
	if (input.type === "page_load" && typeof input.page === "string") return {
		type: "page_load",
		page: input.page
	};
	if (input.type === "form_submit" && typeof input.action_id === "string" && isRecord(input.values)) return {
		type: "form_submit",
		action_id: input.action_id,
		values: input.values
	};
	if (input.type === "block_action" && typeof input.action_id === "string") return {
		type: "block_action",
		action_id: input.action_id
	};
	return null;
}
async function loadCollections(ctx) {
	if (!ctx.schema) return [];
	return (await ctx.schema.listCollections()).map((collection) => ({
		slug: collection.slug,
		label: collection.label || collection.slug
	}));
}
function rowsFor(collections, stored) {
	return collections.map((collection) => {
		const current = stored.find((row) => row.collection === collection.slug);
		return {
			collection: collection.slug,
			indexName: current?.indexName ?? "",
			enabled: current?.enabled ?? false
		};
	});
}
function renderPage(snapshot, collections, hits) {
	const rows = rowsFor(collections, snapshot.indexes);
	const fields = [
		elements.textInput("app_id", "Application ID", {
			initialValue: snapshot.appId,
			placeholder: "ALGOLIA_APP_ID"
		}),
		elements.secretInput("write_api_key", "Write API key", { hasValue: snapshot.writeKeySet }),
		elements.secretInput("query_api_key", "Query API key", { hasValue: snapshot.queryKeySet }),
		elements.secretInput("analytics_api_key", "Analytics API key", { hasValue: snapshot.analyticsKeySet }),
		elements.select("analytics_region", "Analytics region", [{
			label: "United States",
			value: "us"
		}, {
			label: "Europe",
			value: "de"
		}], { initialValue: snapshot.analyticsRegion }),
		...rows.flatMap((row) => {
			const label = collections.find((item) => item.slug === row.collection)?.label ?? row.collection;
			return [elements.toggle(syncActionId(row.collection), `Sync ${label}`, {
				description: row.collection,
				initialValue: row.enabled
			}), elements.textInput(indexActionId(row.collection), `${label} index name`, {
				initialValue: row.indexName,
				placeholder: "articles_prod"
			})];
		})
	];
	const enabled = rows.filter((row) => row.enabled);
	const clearActions = [
		...snapshot.writeKeySet ? [elements.button("clear_write_api_key", "Clear write API key", {
			style: "danger",
			confirm: {
				title: "Clear write API key?",
				text: "Indexing stops until you save a new write key.",
				confirm: "Clear key",
				deny: "Cancel",
				style: "danger"
			}
		})] : [],
		...snapshot.queryKeySet ? [elements.button("clear_query_api_key", "Clear query API key", {
			style: "danger",
			confirm: {
				title: "Clear query API key?",
				text: "Server search stops until you save a new query key.",
				confirm: "Clear key",
				deny: "Cancel"
			}
		})] : [],
		...snapshot.analyticsKeySet ? [elements.button("clear_analytics_api_key", "Clear analytics API key", {
			style: "danger",
			confirm: {
				title: "Clear analytics API key?",
				text: "The Analytics page stays hidden until you save a new analytics key.",
				confirm: "Clear key",
				deny: "Cancel"
			}
		})] : []
	];
	const response = { blocks: [
		blocks.header("Algolia"),
		blocks.context("Published entries in an enabled collection are sent to the index named here. Drafts, scheduled entries, and unpublished edits of a published entry stay out until you publish. Indexing uses the write key. Search from the site with emdash-algolia/search uses the query key. Stats use an Analytics API key with the analytics permission. Every call stays on the server. No key is returned to the browser."),
		blocks.form({
			blockId: "settings",
			fields,
			submit: {
				label: "Save",
				actionId: "save"
			}
		}),
		...clearActions.length > 0 ? [blocks.actions(clearActions)] : [],
		blocks.divider(),
		blocks.section("Sync sends published entries in the background. The Sync page lists every run, its status, and progress, including earlier runs.", { accessory: elements.link("Open sync", {
			kind: "plugin-page",
			path: SYNC_PAGE
		}, { appearance: "primary" }) }),
		blocks.section("Analytics shows the records in each index and the searches Algolia counted over the last 7 days.", { accessory: elements.link("Open analytics", {
			kind: "plugin-page",
			path: ANALYTICS_PAGE
		}, { appearance: "primary" }) }),
		blocks.divider(),
		blocks.header("Test search")
	] };
	if (enabled.length === 0) response.blocks.push(blocks.context("Enable a collection and save an index name before testing search."));
	else response.blocks.push(blocks.form({
		blockId: "test-search",
		fields: [elements.select("test_collection", "Collection", enabled.map((row) => ({
			label: collections.find((item) => item.slug === row.collection)?.label ?? row.collection,
			value: row.collection
		}))), elements.textInput("test_query", "Query")],
		submit: {
			label: "Search",
			actionId: "test_search"
		}
	}));
	if (hits) response.blocks.push(blocks.table({
		pageActionId: "hits_page",
		columns: [
			{
				key: "title",
				label: "Title"
			},
			{
				key: "url",
				label: "URL"
			},
			{
				key: "excerpt",
				label: "Excerpt"
			}
		],
		rows: hits.map((hit) => ({
			title: hit.title,
			url: hit.url ?? "",
			excerpt: truncate(hit.excerpt, 120)
		})),
		emptyText: "No matches."
	}));
	return response;
}
function toast(response, message, type) {
	return {
		...response,
		toast: {
			message,
			type
		}
	};
}
async function handleAdmin(ctx) {
	const interaction = parseInteraction(ctx.input);
	if (!interaction) return { blocks: [] };
	if (interaction.type === "page_load" && interaction.page !== "/settings") return { blocks: [] };
	const collections = await loadCollections(ctx);
	const read = async () => snapshotFromSettings(await readSettings(ctx.settings));
	if (interaction.type === "form_submit" && interaction.action_id === "save") {
		if (!ctx.schema) return toast(renderPage(await read(), collections), "Collections could not be loaded, so settings were not saved.", "error");
		const result = await applySettings(ctx.settings, collections.map((collection) => collection.slug), interaction.values);
		return toast(renderPage(await read(), collections), result.message, result.ok ? "success" : "error");
	}
	if (interaction.type === "block_action" && interaction.action_id === "clear_write_api_key") {
		await ctx.settings.delete("writeApiKey");
		return toast(renderPage(await read(), collections), "Write API key cleared.", "success");
	}
	if (interaction.type === "block_action" && interaction.action_id === "clear_query_api_key") {
		await ctx.settings.delete("queryApiKey");
		return toast(renderPage(await read(), collections), "Query API key cleared.", "success");
	}
	if (interaction.type === "block_action" && interaction.action_id === "clear_analytics_api_key") {
		await ctx.settings.delete("analyticsApiKey");
		return toast(renderPage(await read(), collections), "Analytics API key cleared.", "success");
	}
	if (interaction.type === "form_submit" && interaction.action_id === "test_search") {
		const collection = interaction.values.test_collection;
		const query = interaction.values.test_query;
		const page = renderPage(await read(), collections);
		if (typeof collection !== "string" || typeof query !== "string") return toast(page, "Choose a collection and enter a query.", "error");
		try {
			const stored = await readSettings(ctx.settings);
			const config = searchConfigFromSettings(stored);
			const fetchImpl = fetchFromContext(ctx);
			if (!config || !fetchImpl) throw new AlgoliaNotConfiguredError();
			const result = await runSearch(config, {
				collection,
				query,
				hitsPerPage: 5
			}, fetchImpl);
			return toast(renderPage(snapshotFromSettings(stored), collections, result.hits), `${result.nbHits} matches.`, "success");
		} catch (error) {
			return toast(page, error instanceof CollectionNotIndexedError || error instanceof AlgoliaNotConfiguredError || error instanceof SearchInputError || error instanceof AlgoliaRequestError ? error.message : "Search failed.", "error");
		}
	}
	return renderPage(await read(), collections);
}
// src/analytics.ts
const ANALYTICS_KEY_REQUIRED = "An Analytics API key is required to see stats. Save one in Settings.";
function fetchFrom$1(ctx) {
	if (!ctx.http) return null;
	return (url, init) => ctx.http.fetch(url, init);
}
function distinctIndexes(rows) {
	const grouped = /* @__PURE__ */ new Map();
	for (const row of rows) {
		if (!row.enabled || !row.indexName) continue;
		const collections = grouped.get(row.indexName) ?? [];
		collections.push(row.collection);
		grouped.set(row.indexName, collections);
	}
	return [...grouped.entries()].map(([indexName, collections]) => ({
		indexName,
		collections
	}));
}
function failure(error) {
	return error instanceof AlgoliaRequestError ? error.message : "Algolia stats could not be loaded.";
}
async function readJson(response, apiKey) {
	if (response.status >= 300 && response.status < 400) {
		await response.body?.cancel().catch(() => void 0);
		throw new AlgoliaRequestError(response.status, `Algolia responded with HTTP ${response.status}.`);
	}
	if (!response.ok) {
		const body = redact(await response.text(), apiKey).slice(0, 180);
		throw new AlgoliaRequestError(response.status, body ? `Algolia responded with HTTP ${response.status}: ${body}` : `Algolia responded with HTTP ${response.status}.`);
	}
	return response.json();
}
function countOf(value) {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
function isoDay(date) {
	return date.toISOString().slice(0, 10);
}
function searchWindow(rangeDays, now = /* @__PURE__ */ new Date()) {
	const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
	const start = new Date(end);
	start.setUTCDate(start.getUTCDate() - (rangeDays - 1));
	return {
		startDate: isoDay(start),
		endDate: isoDay(end)
	};
}
function queryText(value) {
	return typeof value === "string" ? value : "";
}
function analyticsQuery(input) {
	const record = isRecord(input) ? input : {};
	const days = queryText(record.days);
	const interval = queryText(record.interval);
	return {
		rangeDays: ANALYTICS_RANGES.find((range) => range === Number(days)) ?? 7,
		interval: interval === "week" || interval === "month" ? interval : "day"
	};
}
function weekStart(iso) {
	const [year, month, day] = iso.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	const weekday = date.getUTCDay();
	date.setUTCDate(date.getUTCDate() - (weekday === 0 ? 6 : weekday - 1));
	return isoDay(date);
}
function bucketSearchDays(days, interval) {
	if (interval === "day") return days;
	const grouped = /* @__PURE__ */ new Map();
	for (const day of days) {
		const key = interval === "week" ? weekStart(day.date) : day.date.slice(0, 7);
		grouped.set(key, (grouped.get(key) ?? 0) + day.count);
	}
	return [...grouped.entries()].map(([date, count]) => ({
		date,
		count
	}));
}
function daysOf(value) {
	if (!Array.isArray(value)) return [];
	return value.flatMap((item) => {
		if (!isRecord(item) || typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return [];
		const count = countOf(item.count);
		return count === null ? [] : [{
			date: item.date,
			count
		}];
	}).sort((left, right) => left.date < right.date ? -1 : left.date > right.date ? 1 : 0);
}
async function recordCount(appId, queryKey, indexName, fetchImpl) {
	try {
		const payload = await createAlgoliaClient(appId, queryKey, fetchImpl).search(indexName, {
			query: "",
			hitsPerPage: 0,
			analytics: false,
			attributesToRetrieve: [],
			attributesToHighlight: []
		});
		const body = isRecord(payload) ? payload : {};
		const records = countOf(body.nbHits);
		if (records === null) return {
			records: null,
			recordsApproximate: false,
			error: "Algolia did not return a record count."
		};
		return {
			records,
			recordsApproximate: (isRecord(body.exhaustive) ? body.exhaustive.nbHits : void 0) === false || body.exhaustiveNbHits === false,
			error: null
		};
	} catch (error) {
		return {
			records: null,
			recordsApproximate: false,
			error: failure(error)
		};
	}
}
async function searchCount(appId, apiKey, region, indexName, window, fetchImpl) {
	try {
		const payload = await readJson(await fetchImpl(`https://analytics.${region}.algolia.com/2/searches/count?${new URLSearchParams({
			index: indexName,
			startDate: window.startDate,
			endDate: window.endDate
		})}`, {
			method: "GET",
			redirect: "manual",
			headers: {
				accept: "application/json",
				"x-algolia-application-id": appId,
				"x-algolia-api-key": apiKey
			}
		}), apiKey);
		const body = isRecord(payload) ? payload : {};
		const searches = countOf(body.count);
		if (searches === null) return {
			searches: null,
			days: [],
			error: "Algolia did not return a search count."
		};
		return {
			searches,
			days: daysOf(body.dates),
			error: null
		};
	} catch (error) {
		return {
			searches: null,
			days: [],
			error: failure(error)
		};
	}
}
async function loadIndex(appId, analyticsKey, queryKey, region, index, window, interval, fetchImpl) {
	const [records, searches] = await Promise.all([queryKey ? recordCount(appId, queryKey, index.indexName, fetchImpl) : Promise.resolve({
		records: null,
		recordsApproximate: false,
		error: "Save a query key to see how many records are in the index."
	}), searchCount(appId, analyticsKey, region, index.indexName, window, fetchImpl)]);
	const error = [records.error, searches.error].filter((item) => item).join(" ");
	return {
		indexName: index.indexName,
		collections: index.collections,
		records: records.records,
		recordsApproximate: records.recordsApproximate,
		searches: searches.searches,
		days: bucketSearchDays(searches.days, interval),
		error: error || null
	};
}
async function handleAnalytics(ctx) {
	const query = analyticsQuery(ctx.input);
	const window = searchWindow(query.rangeDays);
	const base = {
		rangeDays: query.rangeDays,
		interval: query.interval,
		startDate: window.startDate,
		endDate: window.endDate,
		indexes: []
	};
	const stored = await readSettings(ctx.settings);
	const snapshot = snapshotFromSettings(stored);
	const analyticsKey = stored.analyticsApiKey;
	if (!snapshot.analyticsKeySet || typeof analyticsKey !== "string") return {
		...base,
		configured: false,
		message: ANALYTICS_KEY_REQUIRED,
		region: null
	};
	const region = snapshot.analyticsRegion;
	if (!snapshot.appId) return {
		...base,
		configured: true,
		message: "Save an Application ID before loading stats.",
		region
	};
	const indexes = distinctIndexes(normalizeIndexRows(stored.indexes));
	if (indexes.length === 0) return {
		...base,
		configured: true,
		message: "Turn on Sync for a collection and save an index name before loading stats.",
		region
	};
	const fetchImpl = fetchFrom$1(ctx);
	if (!fetchImpl) return {
		...base,
		configured: true,
		message: "Stats could not be loaded.",
		region
	};
	const queryKey = typeof stored.queryApiKey === "string" ? stored.queryApiKey : "";
	return {
		...base,
		configured: true,
		message: null,
		region,
		indexes: await Promise.all(indexes.map((index) => loadIndex(snapshot.appId, analyticsKey, queryKey, region, index, window, query.interval, fetchImpl)))
	};
}
// src/presence.ts
function fetchFrom(ctx) {
	if (!ctx.http) return null;
	return (url, init) => ctx.http.fetch(url, init);
}
function idle(message, indexName = null) {
	return {
		present: null,
		indexName,
		message
	};
}
async function handlePresence(ctx) {
	const url = new URL(ctx.request.url);
	const collection = url.searchParams.get("collection") ?? "";
	const id = url.searchParams.get("id") ?? "";
	if (!isCollectionSlug(collection) || !isObjectId(id)) return idle("This entry cannot be looked up.");
	const stored = await readSettings(ctx.settings);
	const snapshot = snapshotFromSettings(stored);
	const indexName = snapshot.indexes.find((row) => row.collection === collection && row.enabled)?.indexName ?? null;
	if (!indexName) return idle("This collection is not synced to Algolia.");
	const queryKey = stored.queryApiKey;
	if (!snapshot.appId || typeof queryKey !== "string" || queryKey.length === 0) return idle("Save an Application ID and a query key before checking Algolia.");
	const fetchImpl = fetchFrom(ctx);
	if (!fetchImpl) return idle("Algolia could not be checked.", indexName);
	try {
		return {
			present: await createAlgoliaClient(snapshot.appId, queryKey, fetchImpl).hasObject(indexName, id),
			indexName,
			message: null
		};
	} catch (error) {
		return idle(error instanceof AlgoliaRequestError ? error.message : "Algolia could not be checked.", indexName);
	}
}
// src/sync-job.ts
const CONTINUE_NAMES = /* @__PURE__ */ new Set([
	SYNC_TASK,
	SYNC_CONTINUE_A,
	SYNC_CONTINUE_B
]);
function nowIso() {
	return (/* @__PURE__ */ new Date()).toISOString();
}
function newId() {
	return globalThis.crypto.randomUUID();
}
function storedFrom(value) {
	if (!isRecord(value)) return null;
	if (value.status !== "running" && value.status !== "done" && value.status !== "failed" && value.status !== "cancelled") return null;
	if (typeof value.indexed !== "number" || typeof value.failed !== "number") return null;
	if (!Number.isFinite(value.indexed) || !Number.isFinite(value.failed)) return null;
	const updatedAt = typeof value.updatedAt === "string" ? value.updatedAt : nowIso();
	const enqueued = typeof value.enqueued === "number" && Number.isFinite(value.enqueued) && value.enqueued >= 0 ? value.enqueued : 0;
	return {
		id: typeof value.id === "string" && value.id ? value.id : "legacy",
		status: value.status,
		mode: value.mode === "queue" ? "queue" : "direct",
		collection: typeof value.collection === "string" ? value.collection : null,
		cursor: typeof value.cursor === "string" ? value.cursor : null,
		indexed: value.indexed,
		failed: value.failed,
		enqueued,
		listing: value.listing === "done" ? "done" : "running",
		queuedChunks: stringList(value.queuedChunks),
		countedChunks: stringList(value.countedChunks),
		message: typeof value.message === "string" ? value.message : null,
		startedAt: typeof value.startedAt === "string" ? value.startedAt : updatedAt,
		updatedAt
	};
}
function stringList(value) {
	if (!Array.isArray(value)) return [];
	return value.filter((item) => typeof item === "string" && item.length > 0 && item.length <= 300);
}
function errorName(error) {
	return error instanceof Error ? error.name : "Error";
}
function toRun(job) {
	return {
		id: job.id,
		status: job.status,
		collection: job.collection,
		indexed: job.indexed,
		failed: job.failed,
		message: job.message,
		startedAt: job.startedAt,
		updatedAt: job.updatedAt
	};
}
function runFrom(value) {
	if (!isRecord(value)) return null;
	if (value.status !== "running" && value.status !== "done" && value.status !== "failed" && value.status !== "cancelled") return null;
	if (typeof value.id !== "string" || !value.id) return null;
	if (typeof value.indexed !== "number" || typeof value.failed !== "number") return null;
	if (!Number.isFinite(value.indexed) || !Number.isFinite(value.failed)) return null;
	const updatedAt = typeof value.updatedAt === "string" ? value.updatedAt : nowIso();
	return {
		id: value.id,
		status: value.status,
		collection: typeof value.collection === "string" ? value.collection : null,
		indexed: value.indexed,
		failed: value.failed,
		message: typeof value.message === "string" ? value.message : null,
		startedAt: typeof value.startedAt === "string" ? value.startedAt : updatedAt,
		updatedAt
	};
}
function toStatus(job, runs, indexes) {
	if (!job) return {
		status: "idle",
		id: null,
		collection: null,
		indexed: 0,
		failed: 0,
		message: null,
		startedAt: null,
		updatedAt: null,
		runs,
		indexes
	};
	return {
		status: job.status,
		id: job.id,
		collection: job.collection,
		indexed: job.indexed,
		failed: job.failed,
		message: job.message,
		startedAt: job.startedAt,
		updatedAt: job.updatedAt,
		runs,
		indexes
	};
}
async function readJob(ctx) {
	return storedFrom(await ctx.kv.get(SYNC_STATE_KEY));
}
async function readHistory(ctx) {
	const value = await ctx.kv.get(SYNC_HISTORY_KEY);
	if (!Array.isArray(value)) return [];
	const runs = [];
	for (const item of value) {
		const run = runFrom(item);
		if (run) runs.push(run);
		if (runs.length >= 20) break;
	}
	return runs;
}
async function writeHistory(ctx, job) {
	const run = toRun(job);
	const runs = [run, ...(await readHistory(ctx)).filter((item) => item.id !== run.id)].slice(0, 20);
	await ctx.kv.set(SYNC_HISTORY_KEY, runs);
}
async function writeJob(ctx, job) {
	await ctx.kv.set(SYNC_STATE_KEY, job);
	await writeHistory(ctx, job);
}
async function updateJob(ctx, mutate) {
	for (let attempt = 0; attempt < 8; attempt += 1) {
		const current = await ctx.kv.getVersioned(SYNC_STATE_KEY);
		if (!current) return null;
		const job = storedFrom(current.value);
		if (!job) return null;
		const next = mutate(job);
		if (!next) return job;
		if (!(await ctx.kv.compareAndSet("state:sync", current.revision, next)).applied) continue;
		await writeHistory(ctx, next);
		return next;
	}
	throw new Error("Algolia sync job was updated concurrently");
}
async function enabledIndexes(ctx) {
	return normalizeIndexRows(await ctx.settings.get("indexes")).filter((row) => row.enabled).map((row) => ({
		collection: row.collection,
		indexName: row.indexName
	}));
}
async function loadOverview(ctx) {
	const job = await readJob(ctx);
	const history = await readHistory(ctx);
	return toStatus(job, job ? [toRun(job), ...history.filter((item) => item.id !== job.id)].slice(0, 20) : history, await enabledIndexes(ctx));
}
function freshJob(status, message, mode = "direct") {
	const at = nowIso();
	return {
		id: newId(),
		status,
		mode,
		collection: null,
		cursor: null,
		indexed: 0,
		failed: 0,
		enqueued: 0,
		listing: "running",
		queuedChunks: [],
		countedChunks: [],
		message,
		startedAt: at,
		updatedAt: at
	};
}
function queueProgress(enqueued, indexed, failed, complete) {
	const failedText = failed > 0 ? ` ${failed} failed.` : "";
	if (complete) return `Indexed ${indexed} published entries.${failedText} Sync is complete.`;
	return `Queued ${enqueued}. Indexed ${indexed}.${failedText}`;
}
async function refuseReason(ctx) {
	const snapshot = snapshotFromSettings(await readSettings(ctx.settings));
	if (!snapshot.appId) return "Save an Application ID before syncing.";
	if (!snapshot.writeKeySet) return "Save a write key before syncing.";
	if (!snapshot.indexes.some((row) => row.enabled)) return "Turn on Sync for a collection and save before syncing.";
	return null;
}
async function claim(ctx) {
	const current = await ctx.kv.getVersioned(SYNC_LOCK_KEY);
	if (current && typeof current.value.at === "number" && Date.now() - current.value.at < 2e4) return false;
	return (await ctx.kv.compareAndSet(SYNC_LOCK_KEY, current?.revision ?? null, { at: Date.now() })).applied;
}
async function release(ctx) {
	await ctx.kv.delete(SYNC_LOCK_KEY);
}
async function disarm(ctx) {
	if (!ctx.cron) return;
	await ctx.cron.cancel(SYNC_TASK);
	await ctx.cron.cancel(SYNC_CONTINUE_A);
	await ctx.cron.cancel(SYNC_CONTINUE_B);
}
async function arm(ctx, fromTask) {
	if (!ctx.cron) {
		ctx.log.warn("Algolia sync could not schedule the next batch");
		return false;
	}
	await ctx.cron.schedule(SYNC_TASK, { schedule: "* * * * *" });
	const nextName = fromTask === "sync-a" ? SYNC_CONTINUE_B : SYNC_CONTINUE_A;
	await ctx.cron.schedule(nextName, { schedule: new Date(Date.now() + 2e3).toISOString() });
	return true;
}
function finishMessage(job, complete) {
	const failed = job.failed > 0 ? ` ${job.failed} failed.` : "";
	return complete ? `Indexed ${job.indexed} published entries.${failed} Sync is complete.` : `Syncing ${job.collection ?? "entries"}. Indexed ${job.indexed}.${failed}`;
}
async function runSyncBudget(ctx, budgetMs, fromTask) {
	const existing = await readJob(ctx);
	if (!existing || existing.status !== "running") {
		await disarm(ctx);
		return;
	}
	if (!await claim(ctx)) return;
	let job = existing;
	try {
		const deadline = Date.now() + budgetMs;
		let pages = 0;
		while (Date.now() < deadline && pages < 25) {
			const latest = await readJob(ctx);
			if (!latest || latest.status !== "running") return;
			job = latest;
			pages += 1;
			const step = await indexNextPage(ctx, job.collection ? {
				collection: job.collection,
				cursor: job.cursor
			} : null);
			if (step.kind === "blocked") {
				job = {
					...job,
					status: "failed",
					message: step.clearState ? "Turn on Sync for a collection and save before syncing." : "Save an Application ID and a write key before syncing.",
					updatedAt: nowIso()
				};
				await writeJob(ctx, job);
				await disarm(ctx);
				return;
			}
			if (step.kind === "list-error") {
				job = {
					...job,
					status: "failed",
					message: "Sync stopped because entries could not be read.",
					updatedAt: nowIso()
				};
				await writeJob(ctx, job);
				await disarm(ctx);
				return;
			}
			job = {
				...job,
				collection: step.next?.collection ?? step.collection,
				cursor: step.next?.cursor ?? null,
				indexed: job.indexed + step.indexed,
				failed: job.failed + step.failed,
				updatedAt: nowIso()
			};
			if (!step.next) {
				job = {
					...job,
					status: step.cursorMissing ? "failed" : "done",
					message: step.cursorMissing ? "Sync stopped because the next page had no cursor." : finishMessage(job, true)
				};
				await writeJob(ctx, job);
				await disarm(ctx);
				return;
			}
			job = {
				...job,
				status: "running",
				message: finishMessage(job, false)
			};
			await writeJob(ctx, job);
		}
		if (!await arm(ctx, fromTask)) {
			job = {
				...job,
				message: "Sync paused because background tasks are unavailable. Start sync again to continue.",
				updatedAt: nowIso()
			};
			await writeJob(ctx, job);
		}
	} finally {
		await release(ctx);
	}
}
async function markQueueFailed(ctx, message) {
	await updateJob(ctx, (job) => {
		if (job.status !== "running") return null;
		return {
			...job,
			status: "failed",
			message,
			updatedAt: nowIso()
		};
	});
}
async function syncRunActive(ctx, runId) {
	const job = await readJob(ctx);
	return job?.id === runId && job.status === "running";
}
async function accountChunk(ctx, runId, chunkId, indexed, failed) {
	const saved = await updateJob(ctx, (job) => {
		if (job.id !== runId || job.status !== "running") return null;
		if (job.countedChunks.includes(chunkId)) return null;
		const nextIndexed = job.indexed + indexed;
		const nextFailed = job.failed + failed;
		const complete = job.listing === "done" && nextIndexed + nextFailed >= job.enqueued;
		return {
			...job,
			indexed: nextIndexed,
			failed: nextFailed,
			countedChunks: [...job.countedChunks, chunkId],
			status: complete ? "done" : job.status,
			message: queueProgress(job.enqueued, nextIndexed, nextFailed, complete),
			updatedAt: nowIso()
		};
	});
	if (saved && saved.status !== "running") await disarm(ctx);
}
async function runEnqueueBudget(ctx, budgetMs, fromTask) {
	const existing = await readJob(ctx);
	if (!existing || existing.mode !== "queue") return;
	if (existing.status !== "running" || existing.listing === "done") {
		await disarm(ctx);
		return;
	}
	if (!await claim(ctx)) return;
	try {
		const deadline = Date.now() + budgetMs;
		let pages = 0;
		while (Date.now() < deadline && pages < 500) {
			const current = await readJob(ctx);
			if (!current || current.status !== "running") return;
			if (current.listing === "done") {
				await disarm(ctx);
				return;
			}
			pages += 1;
			const step = await listPublishedIds(ctx, current.collection ? {
				collection: current.collection,
				cursor: current.cursor
			} : null);
			if (step.kind === "blocked" || step.kind === "list-error") {
				await markQueueFailed(ctx, step.kind === "list-error" ? "Sync stopped because entries could not be read." : step.clearState ? "Turn on Sync for a collection and save before syncing." : "Save an Application ID and a write key before syncing.");
				await disarm(ctx);
				return;
			}
			const chunkId = `${step.collection}:${current.cursor ?? "_"}`;
			const alreadyQueued = step.ids.length > 0 && current.queuedChunks.includes(chunkId);
			if (step.ids.length > 0 && !alreadyQueued) try {
				if (await sendIndexMessage({
					collection: step.collection,
					ids: step.ids,
					runId: current.id,
					chunkId
				}) === "absent") {
					await markQueueFailed(ctx, "Sync stopped because the queue is unavailable.");
					await disarm(ctx);
					return;
				}
			} catch (error) {
				ctx.log.warn("Algolia queue send failed", { error: errorName(error) });
				if (!await arm(ctx, fromTask)) await markQueueFailed(ctx, "Sync paused because background tasks are unavailable. Start sync again to continue.");
				return;
			}
			const saved = await updateJob(ctx, (job) => {
				if (job.id !== current.id || job.status !== "running") return null;
				const queued = step.ids.length > 0 && !job.queuedChunks.includes(chunkId);
				const enqueued = queued ? job.enqueued + step.ids.length : job.enqueued;
				const queuedChunks = queued ? [...job.queuedChunks, chunkId] : job.queuedChunks;
				const listing = step.next && !step.cursorMissing ? "running" : "done";
				const complete = listing === "done" && !step.cursorMissing && job.indexed + job.failed >= enqueued;
				const status = step.cursorMissing ? "failed" : complete ? "done" : "running";
				return {
					...job,
					collection: step.next?.collection ?? step.collection,
					cursor: step.next?.cursor ?? null,
					enqueued,
					queuedChunks,
					listing,
					status,
					message: step.cursorMissing ? "Sync stopped because the next page had no cursor." : queueProgress(enqueued, job.indexed, job.failed, complete),
					updatedAt: nowIso()
				};
			});
			if (!saved || saved.status !== "running" || saved.listing === "done") {
				await disarm(ctx);
				return;
			}
		}
		if (!await arm(ctx, fromTask)) await markQueueFailed(ctx, "Sync paused because background tasks are unavailable. Start sync again to continue.");
	} catch (error) {
		ctx.log.warn("Algolia sync could not record queue progress", { error: errorName(error) });
		await arm(ctx, fromTask);
	} finally {
		await release(ctx);
	}
}
async function resume(ctx, budgetMs, fromTask) {
	if ((await readJob(ctx))?.mode === "queue") await runEnqueueBudget(ctx, budgetMs, fromTask);
	else await runSyncBudget(ctx, budgetMs, fromTask);
}
async function startSync(ctx) {
	if ((await readJob(ctx))?.status === "running") {
		await resume(ctx, SYNC_START_BUDGET_MS, null);
		return loadOverview(ctx);
	}
	const reason = await refuseReason(ctx);
	if (reason) {
		await writeJob(ctx, freshJob("failed", reason));
		return loadOverview(ctx);
	}
	await writeJob(ctx, freshJob("running", "Sync is running.", await readIndexQueue() ? "queue" : "direct"));
	await resume(ctx, SYNC_START_BUDGET_MS, null);
	return loadOverview(ctx);
}
async function stopSync(ctx) {
	const existing = await readJob(ctx);
	await disarm(ctx);
	if (!existing || existing.status !== "running") return loadOverview(ctx);
	await writeJob(ctx, {
		...existing,
		status: "cancelled",
		message: "Sync stopped.",
		updatedAt: nowIso()
	});
	return loadOverview(ctx);
}
async function continueSync(name, ctx) {
	if (!CONTINUE_NAMES.has(name)) return;
	await resume(ctx, SYNC_BUDGET_MS, name);
}
async function handleSyncStatus(ctx) {
	return loadOverview(ctx);
}
async function handleSyncStart(ctx) {
	return startSync(ctx);
}
async function handleSyncStop(ctx) {
	return stopSync(ctx);
}
// src/reconcile.ts
function messageFrom(input) {
	if (!isRecord(input)) return null;
	if (typeof input.collection !== "string" || !isCollectionSlug(input.collection)) return null;
	if (!Array.isArray(input.ids) || input.ids.length === 0 || input.ids.length > 100) return null;
	if (!input.ids.every((id) => typeof id === "string" && isObjectId(id))) return null;
	if (!(input.runId === null || typeof input.runId === "string" && input.runId.length > 0)) return null;
	if (typeof input.chunkId !== "string" || input.chunkId.length === 0 || input.chunkId.length > 300) return null;
	return {
		collection: input.collection,
		ids: input.ids,
		runId: input.runId,
		chunkId: input.chunkId
	};
}
async function handleReconcile(ctx) {
	const message = messageFrom(ctx.input);
	if (!message) return {
		indexed: 0,
		failed: 0
	};
	if (message.runId && !await syncRunActive(ctx, message.runId)) return {
		indexed: 0,
		failed: 0
	};
	const finalAttempt = ctx.request.headers.get("x-emdash-algolia-final") === "1";
	try {
		const counts = await reconcileIds(ctx, message.collection, message.ids);
		if (message.runId) await accountChunk(ctx, message.runId, message.chunkId, counts.indexed, counts.failed);
		return counts;
	} catch (error) {
		ctx.log.warn("Algolia reconcile failed", { error: error instanceof Error ? error.name : "Error" });
		if (!finalAttempt) throw error;
		if (message.runId) await accountChunk(ctx, message.runId, message.chunkId, 0, message.ids.length);
		return {
			indexed: 0,
			failed: message.ids.length
		};
	}
}
// src/index.ts
function emdashAlgolia(options) {
	const queue = requireQueueName(options);
	return {
		id: PLUGIN_ID,
		version: PLUGIN_VERSION,
		format: "native",
		entrypoint: ENTRYPOINT,
		adminEntry: ADMIN_ENTRY,
		displayName: "Algolia",
		description: "Sync published entries to Algolia and search them from server code.",
		options: { queue }
	};
}
function createPlugin(options) {
	configureQueue(requireQueueName(options));
	return definePlugin({
		id: PLUGIN_ID,
		version: PLUGIN_VERSION,
		displayName: "Algolia",
		description: "Sync published entries to Algolia and search them from server code.",
		capabilities: [
			"content:read",
			"schema:read",
			"network:request:unrestricted"
		],
		allowedHosts: [],
		hooks: {
			...createHooks(),
			cron: {
				timeout: SYNC_TIMEOUT_MS,
				handler: async (event, ctx) => {
					await continueSync(event.name, ctx);
				}
			}
		},
		routes: {
			admin: { handler: handleAdmin },
			"sync-status": { handler: handleSyncStatus },
			"sync-start": { handler: handleSyncStart },
			"sync-stop": { handler: handleSyncStop },
			analytics: { handler: handleAnalytics },
			presence: {
				permission: "content:read",
				handler: handlePresence
			},
			reconcile: {
				permission: "plugins:manage",
				handler: handleReconcile
			}
		},
		admin: {
			pages: [
				{
					path: "/settings",
					label: "Configuration",
					icon: "gear",
					group: "Algolia"
				},
				{
					path: SYNC_PAGE,
					label: "Sync",
					icon: "arrows-clockwise",
					group: "Algolia"
				},
				{
					path: ANALYTICS_PAGE,
					label: "Analytics",
					icon: "chart-bar",
					group: "Algolia"
				}
			],
			settingsSchema: {
				appId: {
					type: "string",
					label: "Application ID",
					description: "Algolia Application ID. Letters and numbers only."
				},
				writeApiKey: {
					type: "secret",
					label: "Write API key",
					description: "Used on the server to add and remove records. Never sent to the browser."
				},
				queryApiKey: {
					type: "secret",
					label: "Query API key",
					description: "Used on the server to search. Never sent to the browser."
				},
				analyticsApiKey: {
					type: "secret",
					label: "Analytics API key",
					description: "Used on the server to read search stats. Needs the analytics permission. Never sent to the browser."
				},
				analyticsRegion: {
					type: "string",
					label: "Analytics region",
					description: "us or de. This is the region shown under Infrastructure, Analytics in the Algolia dashboard."
				}
			}
		}
	});
}
export { createPlugin, createPlugin as default, emdashAlgolia };
