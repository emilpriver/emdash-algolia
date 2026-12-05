import { definePlugin, extractSearchableFields } from "emdash";
import { _ as indexActionId, a as PLUGIN_ID, b as syncActionId, d as applySettings, f as configFromSettings, g as snapshotFromSettings, h as searchConfigFromSettings, i as ENTRYPOINT, l as SYNC_TIMEOUT_MS, m as readSettings, o as PLUGIN_VERSION, p as normalizeIndexRows, r as runSearch, s as REINDEX_STATE_KEY, t as createAlgoliaClient, u as TEXT_FIELD_TYPES, v as isObjectId, x as truncate, y as isRecord } from "./algolia-C2TmldMA.mjs";
import { i as SearchInputError, n as AlgoliaRequestError, r as CollectionNotIndexedError, t as AlgoliaNotConfiguredError } from "./errors-C64GgxEk.mjs";
// node_modules/.pnpm/@emdash-cms+blocks@1.7.0_@date-fns+tz@1.5.0_@types+react@19.3.3_date-fns@4.4.0_react-do_c0ce1860902ccebee104b84b3a20c9f6/node_modules/@emdash-cms/blocks/dist/validation-b8QDNuBx.js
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
// src/record.ts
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
	return {
		titleField,
		bodyFields: (schema?.fields ?? []).filter((field) => field.slug !== titleField && TEXT_FIELD_TYPES.has(field.type)).map((field) => field.slug)
	};
}
function buildRecord(entry, collection, url, fields) {
	const extracted = extractSearchableFields(entry.data, [fields.titleField, ...fields.bodyFields]);
	const title = truncate(extracted[fields.titleField] ?? "", 300) || entry.slug || entry.id;
	const excerpt = truncate(fields.bodyFields.map((field) => extracted[field] ?? "").filter((value) => value.trim().length > 0).join("\n\n"), 500);
	return {
		objectID: entry.id,
		title,
		slug: entry.slug ?? "",
		url,
		locale: entry.locale,
		updatedAt: entry.updatedAt,
		collection,
		excerpt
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
		ctx.log.warn("Algolia settings could not be read", { error: errorName(error) });
		return null;
	}
}
function errorName(error) {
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
async function saveEntry(ctx, client, indexName, collection, content) {
	const entry = entryFromContent(content);
	if (!entry) {
		ctx.log.warn("Algolia skipped an entry without a usable id", { collection });
		return;
	}
	const record = buildRecord(entry, collection, await publicUrl(ctx, collection, entry.id), fieldsFor(await schemaFor(ctx, collection)));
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
			error: errorName(error)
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
			error: errorName(error)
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
function createHooks() {
	return {
		"content:afterPublish": {
			timeout: SYNC_TIMEOUT_MS,
			handler: async (event, ctx) => {
				const content = publishedContent(event.content);
				if (!content) return;
				await upsert(ctx, event.collection, content);
			}
		},
		"content:afterSave": {
			timeout: SYNC_TIMEOUT_MS,
			handler: async (event, ctx) => {
				const content = savedContentForIndex(event.content);
				if (!content) return;
				await upsert(ctx, event.collection, content);
			}
		},
		"content:afterUnpublish": {
			timeout: SYNC_TIMEOUT_MS,
			handler: async (event, ctx) => {
				const id = idOf(event.content);
				if (!id) return;
				await remove(ctx, event.collection, id);
			}
		},
		"content:afterDelete": {
			timeout: SYNC_TIMEOUT_MS,
			handler: (event, ctx) => remove(ctx, event.collection, event.id)
		}
	};
}
function readState(value) {
	if (!isRecord(value) || typeof value.collection !== "string") return null;
	return {
		collection: value.collection,
		cursor: typeof value.cursor === "string" ? value.cursor : null
	};
}
async function reindexStep(ctx) {
	const opened = await openClient(ctx);
	if (!opened || !ctx.content) return {
		indexed: 0,
		failed: 0,
		done: true,
		collection: null
	};
	const targets = opened.config.indexes.filter((row) => row.enabled);
	if (targets.length === 0) {
		await ctx.kv.delete(REINDEX_STATE_KEY);
		return {
			indexed: 0,
			failed: 0,
			done: true,
			collection: null
		};
	}
	const state = readState(await ctx.kv.get(REINDEX_STATE_KEY));
	let index = state ? targets.findIndex((row) => row.collection === state.collection) : 0;
	if (index < 0) index = 0;
	const target = targets[index];
	const cursor = state?.collection === target.collection ? state.cursor ?? void 0 : void 0;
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
			error: errorName(error)
		});
		return {
			indexed: 0,
			failed: 0,
			done: true,
			collection: target.collection
		};
	}
	let indexed = 0;
	let failed = 0;
	for (const item of page.items) {
		if (item.status !== "published") continue;
		try {
			await saveEntry(ctx, opened.client, target.indexName, target.collection, item);
			indexed += 1;
		} catch (error) {
			failed += 1;
			ctx.log.warn("Algolia reindex failed for an entry", {
				collection: target.collection,
				error: errorName(error)
			});
		}
	}
	if (page.hasMore) {
		if (!page.cursor) {
			ctx.log.warn("Algolia reindex stopped because the next page had no cursor", { collection: target.collection });
			await ctx.kv.delete(REINDEX_STATE_KEY);
			return {
				indexed,
				failed,
				done: true,
				collection: target.collection
			};
		}
		await ctx.kv.set(REINDEX_STATE_KEY, {
			collection: target.collection,
			cursor: page.cursor
		});
		return {
			indexed,
			failed,
			done: false,
			collection: target.collection
		};
	}
	const next = targets[index + 1];
	if (next) {
		await ctx.kv.set(REINDEX_STATE_KEY, {
			collection: next.collection,
			cursor: null
		});
		return {
			indexed,
			failed,
			done: false,
			collection: target.collection
		};
	}
	await ctx.kv.delete(REINDEX_STATE_KEY);
	return {
		indexed,
		failed,
		done: true,
		collection: target.collection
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
	const clearActions = [...snapshot.writeKeySet ? [elements.button("clear_write_api_key", "Clear write API key", {
		style: "danger",
		confirm: {
			title: "Clear write API key?",
			text: "Indexing stops until you save a new write key.",
			confirm: "Clear key",
			deny: "Cancel",
			style: "danger"
		}
	})] : [], ...snapshot.queryKeySet ? [elements.button("clear_query_api_key", "Clear query API key", {
		style: "danger",
		confirm: {
			title: "Clear query API key?",
			text: "Server search stops until you save a new query key.",
			confirm: "Clear key",
			deny: "Cancel"
		}
	})] : []];
	const response = { blocks: [
		blocks.header("Algolia"),
		blocks.context("Published entries in an enabled collection are sent to the index named here. Drafts, scheduled entries, and unpublished edits of a published entry stay out until you publish. Indexing uses the write key. Search from the site with emdash-algolia/search uses the query key. Both calls stay on the server. Neither key is returned to the browser."),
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
		blocks.header("Reindex"),
		blocks.context("Reindex sends one page of published entries per click and keeps its place. Click it again until the index is caught up."),
		blocks.actions([elements.button("reindex", "Reindex published entries", { style: "primary" }), elements.button("reindex_reset", "Start reindex over", { style: "secondary" })]),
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
	if (interaction.type === "block_action" && interaction.action_id === "reindex_reset") {
		await ctx.kv.delete(REINDEX_STATE_KEY);
		return toast(renderPage(await read(), collections), "Reindex will start from the first collection.", "info");
	}
	if (interaction.type === "block_action" && interaction.action_id === "reindex") {
		const step = await reindexStep(ctx);
		const page = renderPage(await read(), collections);
		if (!step.collection && step.done) {
			const snapshot = await read();
			return toast(page, !snapshot.appId ? "Save an Application ID before reindexing." : !snapshot.writeKeySet ? "Save a write key before reindexing." : snapshot.indexes.some((row) => row.enabled) ? "Nothing to reindex." : "Turn on Sync for a collection and save before reindexing.", "error");
		}
		const name = step.collection ?? "entries";
		const detail = step.failed > 0 ? ` ${step.failed} failed.` : "";
		return toast(page, step.done ? `Indexed ${step.indexed} published entries in ${name}.${detail} Reindex is complete.` : `Indexed ${step.indexed} published entries in ${name}.${detail} Click Reindex to continue.`, step.failed > 0 ? "error" : "success");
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
// src/index.ts
function emdashAlgolia() {
	return {
		id: PLUGIN_ID,
		version: PLUGIN_VERSION,
		format: "native",
		entrypoint: ENTRYPOINT,
		displayName: "Algolia",
		description: "Sync published entries to Algolia and search them from server code."
	};
}
function createPlugin() {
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
		hooks: createHooks(),
		routes: { admin: { handler: handleAdmin } },
		admin: {
			pages: [{
				path: "/settings",
				label: "Algolia",
				icon: "magnifying-glass"
			}],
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
				}
			}
		}
	});
}
export { createPlugin, createPlugin as default, emdashAlgolia };
