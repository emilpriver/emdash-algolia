import { blocks, elements, type BlockResponse } from "@emdash-cms/blocks/server";
import type { RouteContext } from "emdash";

import { runSearch, type SearchHit } from "./algolia.js";
import { ANALYTICS_PAGE, SETTINGS_PAGE, SYNC_PAGE } from "./constants.js";
import {
  AlgoliaNotConfiguredError,
  AlgoliaRequestError,
  CollectionNotIndexedError,
  SearchInputError,
} from "./errors.js";
import { fetchFromContext } from "./indexing.js";
import {
  applySettings,
  searchConfigFromSettings,
  readSettings,
  snapshotFromSettings,
  type IndexRow,
  type SettingsSnapshot,
} from "./settings.js";
import { indexActionId, isRecord, syncActionId, truncate } from "./values.js";

interface CollectionChoice {
  slug: string;
  label: string;
}

type Interaction =
  | { type: "page_load"; page: string }
  | { type: "form_submit"; action_id: string; values: Record<string, unknown> }
  | { type: "block_action"; action_id: string };

function parseInteraction(input: unknown): Interaction | null {
  if (!isRecord(input) || typeof input.type !== "string") return null;
  if (input.type === "page_load" && typeof input.page === "string") {
    return { type: "page_load", page: input.page };
  }
  if (input.type === "form_submit" && typeof input.action_id === "string" && isRecord(input.values)) {
    return { type: "form_submit", action_id: input.action_id, values: input.values };
  }
  if (input.type === "block_action" && typeof input.action_id === "string") {
    return { type: "block_action", action_id: input.action_id };
  }
  return null;
}

async function loadCollections(ctx: RouteContext): Promise<CollectionChoice[]> {
  if (!ctx.schema) return [];
  const collections = await ctx.schema.listCollections();
  return collections.map((collection) => ({
    slug: collection.slug,
    label: collection.label || collection.slug,
  }));
}

function rowsFor(collections: CollectionChoice[], stored: IndexRow[]): IndexRow[] {
  return collections.map((collection) => {
    const current = stored.find((row) => row.collection === collection.slug);
    return {
      collection: collection.slug,
      indexName: current?.indexName ?? "",
      enabled: current?.enabled ?? false,
    };
  });
}

function renderPage(
  snapshot: SettingsSnapshot,
  collections: CollectionChoice[],
  hits?: SearchHit[],
): BlockResponse {
  const rows = rowsFor(collections, snapshot.indexes);
  const fields = [
    elements.textInput("app_id", "Application ID", {
      initialValue: snapshot.appId,
      placeholder: "ALGOLIA_APP_ID",
    }),
    elements.secretInput("write_api_key", "Write API key", { hasValue: snapshot.writeKeySet }),
    elements.secretInput("query_api_key", "Query API key", { hasValue: snapshot.queryKeySet }),
    elements.secretInput("analytics_api_key", "Analytics API key", { hasValue: snapshot.analyticsKeySet }),
    elements.select(
      "analytics_region",
      "Analytics region",
      [
        { label: "United States", value: "us" },
        { label: "Europe", value: "de" },
      ],
      { initialValue: snapshot.analyticsRegion },
    ),
    ...rows.flatMap((row) => {
      const collection = collections.find((item) => item.slug === row.collection);
      const label = collection?.label ?? row.collection;
      return [
        elements.toggle(syncActionId(row.collection), `Sync ${label}`, {
          description: row.collection,
          initialValue: row.enabled,
        }),
        elements.textInput(indexActionId(row.collection), `${label} index name`, {
          initialValue: row.indexName,
          placeholder: "articles_prod",
        }),
      ];
    }),
  ];

  const enabled = rows.filter((row) => row.enabled);
  const clearActions = [
    ...(snapshot.writeKeySet
      ? [
          elements.button("clear_write_api_key", "Clear write API key", {
            style: "danger" as const,
            confirm: {
              title: "Clear write API key?",
              text: "Indexing stops until you save a new write key.",
              confirm: "Clear key",
              deny: "Cancel",
              style: "danger" as const,
            },
          }),
        ]
      : []),
    ...(snapshot.queryKeySet
      ? [
          elements.button("clear_query_api_key", "Clear query API key", {
            style: "danger" as const,
            confirm: {
              title: "Clear query API key?",
              text: "Server search stops until you save a new query key.",
              confirm: "Clear key",
              deny: "Cancel",
            },
          }),
        ]
      : []),
    ...(snapshot.analyticsKeySet
      ? [
          elements.button("clear_analytics_api_key", "Clear analytics API key", {
            style: "danger" as const,
            confirm: {
              title: "Clear analytics API key?",
              text: "The Analytics page stays hidden until you save a new analytics key.",
              confirm: "Clear key",
              deny: "Cancel",
            },
          }),
        ]
      : []),
  ];
  const response: BlockResponse = {
    blocks: [
      blocks.header("Algolia"),
      blocks.context(
        "Published entries in an enabled collection are sent to the index named here. Drafts, scheduled entries, and unpublished edits of a published entry stay out until you publish. Indexing uses the write key. Search from the site with emdash-algolia/search uses the query key. Stats use an Analytics API key with the analytics permission. Every call stays on the server. No key is returned to the browser.",
      ),
      blocks.form({
        blockId: "settings",
        fields,
        submit: { label: "Save", actionId: "save" },
      }),
      ...(clearActions.length > 0 ? [blocks.actions(clearActions)] : []),
      blocks.divider(),
      blocks.section(
        "Sync sends published entries in the background. The Sync page lists every run, its status, and progress, including earlier runs.",
        {
          accessory: elements.link("Open sync", { kind: "plugin-page", path: SYNC_PAGE }, { appearance: "primary" }),
        },
      ),
      blocks.section("Analytics shows the records in each index and the searches Algolia counted over the last 7 days.", {
        accessory: elements.link(
          "Open analytics",
          { kind: "plugin-page", path: ANALYTICS_PAGE },
          { appearance: "primary" },
        ),
      }),
      blocks.divider(),
      blocks.header("Test search"),
    ],
  };

  if (enabled.length === 0) {
    response.blocks.push(
      blocks.context("Enable a collection and save an index name before testing search."),
    );
  } else {
    response.blocks.push(
      blocks.form({
        blockId: "test-search",
        fields: [
          elements.select(
            "test_collection",
            "Collection",
            enabled.map((row) => ({
              label: collections.find((item) => item.slug === row.collection)?.label ?? row.collection,
              value: row.collection,
            })),
          ),
          elements.textInput("test_query", "Query"),
        ],
        submit: { label: "Search", actionId: "test_search" },
      }),
    );
  }

  if (hits) {
    response.blocks.push(
      blocks.table({
        pageActionId: "hits_page",
        columns: [
          { key: "title", label: "Title" },
          { key: "url", label: "URL" },
          { key: "excerpt", label: "Excerpt" },
        ],
        rows: hits.map((hit) => ({
          title: hit.title,
          url: hit.url ?? "",
          excerpt: truncate(hit.excerpt, 120),
        })),
        emptyText: "No matches.",
      }),
    );
  }

  return response;
}

function toast(response: BlockResponse, message: string, type: "success" | "error" | "info"): BlockResponse {
  return { ...response, toast: { message, type } };
}

export async function handleAdmin(ctx: RouteContext): Promise<BlockResponse> {
  const interaction = parseInteraction(ctx.input);
  if (!interaction) return { blocks: [] };
  if (interaction.type === "page_load" && interaction.page !== SETTINGS_PAGE) return { blocks: [] };

  const collections = await loadCollections(ctx);
  const read = async () => snapshotFromSettings(await readSettings(ctx.settings));

  if (interaction.type === "form_submit" && interaction.action_id === "save") {
    if (!ctx.schema) {
      return toast(
        renderPage(await read(), collections),
        "Collections could not be loaded, so settings were not saved.",
        "error",
      );
    }
    const result = await applySettings(
      ctx.settings,
      collections.map((collection) => collection.slug),
      interaction.values,
    );
    const page = renderPage(await read(), collections);
    return toast(page, result.message, result.ok ? "success" : "error");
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
    if (typeof collection !== "string" || typeof query !== "string") {
      return toast(page, "Choose a collection and enter a query.", "error");
    }
    try {
      const stored = await readSettings(ctx.settings);
      const config = searchConfigFromSettings(stored);
      const fetchImpl = fetchFromContext(ctx);
      if (!config || !fetchImpl) throw new AlgoliaNotConfiguredError();
      const result = await runSearch(config, { collection, query, hitsPerPage: 5 }, fetchImpl);
      return toast(
        renderPage(snapshotFromSettings(stored), collections, result.hits),
        `${result.nbHits} matches.`,
        "success",
      );
    } catch (error) {
      const message =
        error instanceof CollectionNotIndexedError ||
        error instanceof AlgoliaNotConfiguredError ||
        error instanceof SearchInputError ||
        error instanceof AlgoliaRequestError
          ? error.message
          : "Search failed.";
      return toast(page, message, "error");
    }
  }

  return renderPage(await read(), collections);
}
