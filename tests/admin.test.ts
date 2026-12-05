import { validateBlockResponse, type BlockResponse } from "@emdash-cms/blocks/server";
import { PluginSettingEncryptionError } from "emdash";
import { describe, expect, it } from "vitest";

import { createPlugin } from "../src/index.js";
import { WRITE_KEY, APP_ID, QUERY_KEY, harness, route } from "./helpers.js";

function pluginRoute() {
  const plugin = createPlugin({ queue: "ALGOLIA_SYNC" });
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
    expect(validateBlockResponse(response, { pluginPagePaths: ["/settings", "/sync", "/analytics"] }).valid).toBe(true);
    expect(serialized).toContain("Open analytics");
    expect(JSON.stringify(response)).toContain("Open sync");
    expect(JSON.stringify(response)).not.toContain("Reindex published entries");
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
    expect(env.store.sets).not.toContain("analyticsApiKey");
    expect(env.store.values.get("indexes")).toEqual([
      { collection: "articles", indexName: "articles_prod", enabled: true },
      { collection: "pages", indexName: "", enabled: false },
    ]);
    expect(JSON.stringify(response)).not.toContain(WRITE_KEY);
  });

  it("keeps a saved analytics key when the field is empty", async () => {
    const env = harness({
      settings: {
        appId: APP_ID,
        writeApiKey: WRITE_KEY,
        queryApiKey: QUERY_KEY,
        analyticsApiKey: "analytics-key-test-value",
        analyticsRegion: "de",
        indexes: [],
      },
    });
    const response = await pluginRoute()(
      route(env.ctx, {
        type: "form_submit",
        action_id: "save",
        values: {
          app_id: APP_ID,
          write_api_key: "",
          query_api_key: "",
          analytics_api_key: "  ",
          analytics_region: "us",
          sync_articles: true,
          index_articles: "articles_prod",
          sync_pages: false,
          index_pages: "",
        },
      }),
    );
    expect(env.store.values.get("analyticsApiKey")).toBe("analytics-key-test-value");
    expect(env.store.values.get("analyticsRegion")).toBe("us");
    expect(JSON.stringify(response)).not.toContain("analytics-key-test-value");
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

  it("points settings at the sync page", async () => {
    const env = harness();
    const response = (await pluginRoute()(
      route(env.ctx, { type: "page_load", page: "/settings" }),
    )) as BlockResponse;
    const serialized = JSON.stringify(response);
    expect(serialized).toContain("\"path\":\"/sync\"");
    expect(serialized).not.toContain("\"action_id\":\"reindex\"");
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
    expect(env.calls[0]?.url).toBe(`https://${APP_ID}-dsn.algolia.net/1/indexes/articles_prod/query`);
    expect(new Headers(env.calls[0]?.init?.headers).get("x-algolia-api-key")).toBe(QUERY_KEY);
    const serialized = JSON.stringify(response);
    expect(serialized).not.toContain(WRITE_KEY);
    expect(serialized).not.toContain(QUERY_KEY);
    expect(serialized).not.toContain("someone_elses_index");
    expect(serialized).toContain("Launch");
  });
});
