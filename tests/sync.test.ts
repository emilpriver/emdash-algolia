import { describe, expect, it } from "vitest";

import { createPlugin, emdashAlgolia } from "../src/index.js";
import { continueSync, handleSyncStatus, startSync, stopSync } from "../src/sync-job.js";
import type { SyncStatus } from "../src/sync-types.js";
import { APP_ID, ENTRY_ID, QUERY_KEY, WRITE_KEY, entry, harness, route } from "./helpers.js";

function syncRoute(name: "sync-status" | "sync-start" | "sync-stop") {
  const handler = createPlugin({ queue: "ALGOLIA_SYNC" }).routes[name]?.handler;
  if (!handler) throw new Error(`missing ${name}`);
  return handler;
}

describe("background sync", () => {
  it("registers the sync page and a server status route", () => {
    const plugin = createPlugin({ queue: "ALGOLIA_SYNC" });
    expect(emdashAlgolia({ queue: "ALGOLIA_SYNC" }).adminEntry).toBe("emdash-algolia/admin");
    expect(plugin.admin.entry).toBeUndefined();
    expect(plugin.admin.pages?.[0]).toMatchObject({
      path: "/settings",
      label: "Configuration",
    });
    expect(plugin.admin.pages?.map((page) => page.path)).toEqual(["/settings", "/sync", "/analytics"]);
    expect(plugin.admin.pages?.every((page) => page.group === "Algolia")).toBe(true);
    expect(plugin.hooks.cron).toBeTruthy();
    expect(plugin.routes["sync-status"]).toBeTruthy();
  });

  it("refuses to start when sync is off and does not call Algolia", async () => {
    const env = harness({
      settings: {
        appId: APP_ID,
        writeApiKey: WRITE_KEY,
        queryApiKey: QUERY_KEY,
        indexes: [{ collection: "articles", indexName: "articles_prod", enabled: false }],
      },
    });
    const status = (await syncRoute("sync-start")(route(env.ctx, {}))) as SyncStatus;
    expect(status).toMatchObject({
      status: "failed",
      message: "Turn on Sync for a collection and save before syncing.",
      indexed: 0,
      indexes: [],
    });
    expect(status.runs).toEqual([expect.objectContaining({ id: status.id, status: "failed", indexed: 0 })]);
    expect(env.calls).toEqual([]);
    expect(env.cron.tasks.size).toBe(0);
    expect(JSON.stringify(status)).not.toContain(WRITE_KEY);
    expect(JSON.stringify(status)).not.toContain(QUERY_KEY);
  });

  it("syncs published entries in the background and reports completion", async () => {
    const env = harness();
    let page = 0;
    env.ctx.content!.list = async (_collection, options) => {
      expect(options?.where).toEqual({ status: "published" });
      page += 1;
      if (page === 1) {
        return {
          items: [entry({ status: "draft", id: "draft-id" }), entry()],
          cursor: "next",
          hasMore: true,
        };
      }
      return { items: [entry({ id: "01HCONTENTID00000000000001", slug: "second" })], cursor: undefined, hasMore: false };
    };

    const started = await startSync(env.ctx);
    expect(started.status).toBe("done");
    expect(started.indexed).toBe(2);
    expect(started.failed).toBe(0);
    expect(started.message).toContain("Sync is complete.");
    expect(env.cron.tasks.size).toBe(0);
    expect(env.calls.map((call) => call.url)).toEqual([
      `https://${APP_ID}.algolia.net/1/indexes/articles_prod/batch`,
      `https://${APP_ID}.algolia.net/1/indexes/articles_prod/batch`,
    ]);
    const firstBody = JSON.parse(String(env.calls[0]?.init?.body));
    expect(firstBody.requests).toEqual([
      expect.objectContaining({
        action: "updateObject",
        body: expect.objectContaining({ objectID: ENTRY_ID, title: "Launch" }),
      }),
    ]);
    expect(JSON.stringify(firstBody)).not.toContain("draft-id");
    expect(JSON.stringify(started)).not.toContain(WRITE_KEY);

    const status = await handleSyncStatus(route(env.ctx, {}));
    expect(status.status).toBe("done");
    expect(JSON.stringify(status)).not.toContain(QUERY_KEY);
  });

  it("keeps a cursor and schedules the next batch when more entries remain", async () => {
    const env = harness();
    env.ctx.content!.list = async () => ({
      items: [entry()],
      cursor: "next",
      hasMore: true,
    });
    const started = await startSync(env.ctx);
    expect(started.status).toBe("running");
    expect(started.indexed).toBeGreaterThan(0);
    expect(env.calls.length).toBe(started.indexed);
    expect(env.cron.tasks.has("sync")).toBe(true);
    expect(env.cron.tasks.get("sync")).toBe("* * * * *");
    expect(env.cron.tasks.has("sync-a")).toBe(true);
    const during = await handleSyncStatus(route(env.ctx, {}));
    expect(during.id).toBe(started.id);
    expect(during.runs[0]?.id).toBe(started.id);
    expect(during).not.toHaveProperty("cursor");
    expect(during.runs[0]).not.toHaveProperty("cursor");

    const callsBefore = env.calls.length;
    await continueSync("sync-a", env.ctx);
    expect(env.calls.length).toBeGreaterThan(callsBefore);
    expect(env.cron.tasks.has("sync-b")).toBe(true);

    const stopped = await stopSync(env.ctx);
    expect(stopped.status).toBe("cancelled");
    expect(stopped.message).toBe("Sync stopped.");
    expect(stopped.id).toBe(started.id);
    expect(stopped.runs[0]).toMatchObject({ id: started.id, status: "cancelled" });
    expect(env.cron.tasks.size).toBe(0);
    const callsAfterStop = env.calls.length;
    await continueSync("sync", env.ctx);
    expect(env.calls.length).toBe(callsAfterStop);

    const again = await startSync(env.ctx);
    expect(again.id).not.toBe(started.id);
    expect(again.runs.find((run) => run.id === started.id)?.status).toBe("cancelled");
    expect(JSON.stringify(again)).not.toContain(WRITE_KEY);
  });

  it("keeps earlier syncs and lists enabled indexes without reading API keys", async () => {
    const env = harness();
    const ids: string[] = [];
    for (let i = 0; i < 21; i += 1) {
      const status = await startSync(env.ctx);
      expect(status.status).toBe("done");
      if (status.id) ids.push(status.id);
    }
    env.store.reads.length = 0;
    const latest = await handleSyncStatus(route(env.ctx, {}));
    expect(env.store.reads).toEqual(["indexes"]);
    expect(latest.runs).toHaveLength(20);
    expect(latest.runs[0]?.id).toBe(ids[20]);
    expect(latest.runs[19]?.id).toBe(ids[1]);
    expect(latest.runs.some((run) => run.id === ids[0])).toBe(false);
    expect(latest.indexes).toEqual([{ collection: "articles", indexName: "articles_prod" }]);
    expect(latest).not.toHaveProperty("cursor");
    expect(JSON.stringify(latest)).not.toContain(WRITE_KEY);
    expect(JSON.stringify(latest)).not.toContain(QUERY_KEY);
  });
});
