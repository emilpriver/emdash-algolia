import { describe, expect, it } from "vitest";

import { createPlugin } from "../src/index.js";
import { handlePresence } from "../src/presence.js";
import { APP_ID, ENTRY_ID, QUERY_KEY, WRITE_KEY, harness, route } from "./helpers.js";

const PRESENCE_URL = `https://plugin.test/presence?collection=articles&id=${ENTRY_ID}`;

describe("entry presence", () => {
  it("looks the entry id up on the search host and does not return the record", async () => {
    const env = harness({
      fetchImpl: async () =>
        Response.json({
          objectID: ENTRY_ID,
          title: "Secret title",
          writeApiKey: WRITE_KEY,
        }),
    });
    const status = await handlePresence(route(env.ctx, {}, PRESENCE_URL));
    expect(status).toEqual({ present: true, indexName: "articles_prod", message: null });
    expect(env.calls).toHaveLength(1);
    expect(env.calls[0]?.url).toBe(
      `https://${APP_ID}-dsn.algolia.net/1/indexes/articles_prod/${ENTRY_ID}`,
    );
    expect(env.calls[0]?.init?.method).toBe("GET");
    expect(new Headers(env.calls[0]?.init?.headers).get("x-algolia-api-key")).toBe(QUERY_KEY);
    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain("Secret title");
    expect(serialized).not.toContain(QUERY_KEY);
    expect(serialized).not.toContain(WRITE_KEY);
    expect(createPlugin({ queue: "ALGOLIA_SYNC" }).routes.presence?.permission).toBe("content:read");
  });

  it("treats a missing object as absent", async () => {
    const env = harness({
      fetchImpl: async () => new Response(JSON.stringify({ message: "ObjectID does not exist" }), { status: 404 }),
    });
    const status = await handlePresence(route(env.ctx, {}, PRESENCE_URL));
    expect(status).toEqual({ present: false, indexName: "articles_prod", message: null });
  });

  it("does not call Algolia when the collection is not synced", async () => {
    const env = harness();
    const status = await handlePresence(
      route(env.ctx, {}, `https://plugin.test/presence?collection=pages&id=${ENTRY_ID}`),
    );
    expect(status).toEqual({
      present: null,
      indexName: null,
      message: "This collection is not synced to Algolia.",
    });
    expect(env.calls).toEqual([]);
  });

  it("does not call Algolia without a query key", async () => {
    const env = harness({
      settings: {
        appId: APP_ID,
        writeApiKey: WRITE_KEY,
        indexes: [{ collection: "articles", indexName: "articles_prod", enabled: true }],
      },
    });
    const status = await handlePresence(route(env.ctx, {}, PRESENCE_URL));
    expect(status.message).toBe("Save an Application ID and a query key before checking Algolia.");
    expect(env.calls).toEqual([]);
  });

  it("reports an Algolia error without the query key", async () => {
    const env = harness({
      fetchImpl: async () =>
        new Response(JSON.stringify({ message: `denied ${QUERY_KEY}` }), { status: 403 }),
    });
    const status = await handlePresence(route(env.ctx, {}, PRESENCE_URL));
    expect(status.present).toBeNull();
    expect(status.indexName).toBe("articles_prod");
    expect(status.message).toContain("HTTP 403");
    expect(status.message).not.toContain(QUERY_KEY);
  });
});
