import { validateBlockResponse, type BlockResponse } from "@emdash-cms/blocks/server";
import { PluginSettingEncryptionError } from "emdash";
import { describe, expect, it } from "vitest";

import { createPlugin } from "../src/index.js";
import { WRITE_KEY, APP_ID, QUERY_KEY, harness, route } from "./helpers.js";

function pluginRoute() {
  const plugin = createPlugin();
  const handler = plugin.routes.admin?.handler;
  if (!handler) throw new Error("missing admin route");
  return handler;
}

describe("admin settings", () => {
  it("shows that secrets exist without returning them", async () => {
    const env = harness();
    const response = await pluginRoute()(route(env.ctx, { type: "page_load", page: "/settings" }));
    const serialized = JSON.stringify(response);
    expect(serialized).not.toContain(WRITE_KEY);
    expect(serialized).not.toContain(QUERY_KEY);
    expect(serialized).toContain('"has_value":true');
    expect(validateBlockResponse(response, { pluginPagePaths: ["/settings"] }).valid).toBe(true);
  });

  it("keeps a saved key when the secret field is empty", async () => {
    const env = harness();
    const response = await pluginRoute()(
      route(env.ctx, {
        type: "form_submit",
        action_id: "save",
        values: {
          app_id: APP_ID,
          write_api_key: "",
          query_api_key: "   ",
          sync_articles: true,
          index_articles: "articles_prod",
          sync_pages: false,
          index_pages: "",
        },
      }),
    );
    expect(env.store.sets).not.toContain("writeApiKey");
    expect(env.store.sets).not.toContain("queryApiKey");
    expect(env.store.values.get("writeApiKey")).toBe(WRITE_KEY);
    expect(env.store.values.get("indexes")).toEqual([
      { collection: "articles", indexName: "articles_prod", enabled: true },
      { collection: "pages", indexName: "", enabled: false },
    ]);
    expect(JSON.stringify(response)).not.toContain(WRITE_KEY);
  });

  it("reports a missing encryption key and does not store the index map", async () => {
    const env = harness({ settings: {} });
    env.ctx.settings.set = async () => {
      throw new PluginSettingEncryptionError("PLUGIN_SETTING_ENCRYPTION_KEY_MISSING", "missing");
    };
    const response = (await pluginRoute()(
      route(env.ctx, {
        type: "form_submit",
        action_id: "save",
        values: {
          app_id: APP_ID,
          write_api_key: "new-write-key",
          sync_articles: true,
          index_articles: "articles_prod",
        },
      }),
    )) as BlockResponse;
    expect(response.toast?.message).toContain("EMDASH_ENCRYPTION_KEY");
    expect(env.store.values.has("indexes")).toBe(false);
    expect(JSON.stringify(response)).not.toContain("new-write-key");
  });

  it("tells you to turn on sync when the keys are saved but no collection is enabled", async () => {
    const env = harness({
      settings: {
        appId: APP_ID,
        writeApiKey: WRITE_KEY,
        queryApiKey: QUERY_KEY,
        indexes: [{ collection: "articles", indexName: "articles_prod", enabled: false }],
      },
    });
    const response = (await pluginRoute()(
      route(env.ctx, { type: "block_action", action_id: "reindex" }),
    )) as BlockResponse;
    expect(response.toast?.message).toBe("Turn on Sync for a collection and save before reindexing.");
    expect(env.calls).toEqual([]);
  });

  it("searches the mapped index with the stored query key", async () => {
    const env = harness({
      fetchImpl: async () =>
        Response.json({
          hits: [
            {
              objectID: "01HCONTENTID00000000000000",
              title: "Launch",
              excerpt: "Hello",
              writeApiKey: WRITE_KEY,
              _highlightResult: { title: { value: WRITE_KEY } },
            },
          ],
          nbHits: 1,
          page: 0,
          hitsPerPage: 5,
          nbPages: 1,
        }),
    });
    const response = await pluginRoute()(
      route(env.ctx, {
        type: "form_submit",
        action_id: "test_search",
        values: {
          test_collection: "articles",
          test_query: "launch",
          indexName: "someone_elses_index",
        },
      }),
    );
    expect(env.calls[0]?.url).toBe(`https://${APP_ID}.algolia.net/1/indexes/articles_prod/query`);
    expect(new Headers(env.calls[0]?.init?.headers).get("x-algolia-api-key")).toBe(QUERY_KEY);
    const serialized = JSON.stringify(response);
    expect(serialized).not.toContain(WRITE_KEY);
    expect(serialized).not.toContain(QUERY_KEY);
    expect(serialized).not.toContain("someone_elses_index");
    expect(serialized).toContain("Launch");
  });
});
