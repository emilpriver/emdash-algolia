import { describe, expect, it } from "vitest";

import { createPlugin } from "../src/index.js";
import { reindexStep } from "../src/indexing.js";
import { WRITE_KEY, APP_ID, ENTRY_ID, entry, harness } from "./helpers.js";

async function runHook(
  name: "content:afterSave" | "content:afterPublish" | "content:afterUnpublish" | "content:afterDelete",
  env: ReturnType<typeof harness>,
  event: { collection: string; content?: ReturnType<typeof entry>; id?: string; permanent?: boolean },
) {
  const plugin = createPlugin({ queue: "ALGOLIA_SYNC" });
  const hook = plugin.hooks[name];
  if (!hook) throw new Error(`missing ${name}`);
  const payload =
    name === "content:afterDelete"
      ? { id: event.id ?? ENTRY_ID, collection: event.collection, permanent: event.permanent ?? false }
      : { content: event.content ?? entry(), collection: event.collection, isNew: false };
  await (hook.handler as (event: unknown, ctx: typeof env.ctx) => Promise<void>)(payload, env.ctx);
}

describe("indexing hooks", () => {
  it("declares read access and an operator-supplied Algolia host", () => {
    const plugin = createPlugin({ queue: "ALGOLIA_SYNC" });
    expect(plugin.capabilities).toEqual(
      expect.arrayContaining(["content:read", "schema:read", "network:request:unrestricted"]),
    );
    expect(plugin.allowedHosts).toEqual([]);
    expect(plugin.admin.settingsSchema?.writeApiKey.type).toBe("secret");
    expect(plugin.admin.settingsSchema?.queryApiKey.type).toBe("secret");
    expect(plugin.admin.settingsSchema?.analyticsApiKey.type).toBe("secret");
    expect(plugin.id).toBe("emdash-algolia");
    expect(plugin.version).toBe("0.1.0");
  });

  it("ignores drafts and scheduled entries", async () => {
    const env = harness();
    await runHook("content:afterSave", env, {
      collection: "articles",
      content: entry({ status: "draft" }),
    });
    await runHook("content:afterSave", env, {
      collection: "articles",
      content: entry({ status: "scheduled" }),
    });
    expect(env.calls).toEqual([]);
    expect(env.store.reads).toEqual([]);
  });

  it("leaves the published Algolia record unchanged when a draft edit is saved", async () => {
    const env = harness();
    await runHook("content:afterSave", env, {
      collection: "articles",
      content: {
        ...entry(),
        data: {
          title: "Draft title",
          body: [{ _type: "block", children: [{ _type: "span", text: "Unpublished edit" }] }],
        },
        liveData: {
          title: "Launch",
          body: [{ _type: "block", children: [{ _type: "span", text: "Hello world" }] }],
        },
      },
    });
    expect(env.calls).toEqual([]);
    expect(env.store.reads).toEqual([]);
  });

  it("ignores a published save for a collection that is not enabled", async () => {
    const env = harness();
    await runHook("content:afterSave", env, { collection: "pages", content: entry() });
    expect(env.calls).toEqual([]);
    expect(env.store.reads).toEqual(["indexes"]);
  });

  it("writes a published entry and removes it when it is unpublished or deleted", async () => {
    const env = harness();
    await runHook("content:afterPublish", env, { collection: "articles", content: entry() });
    await runHook("content:afterSave", env, { collection: "articles", content: entry() });
    await runHook("content:afterUnpublish", env, { collection: "articles", content: entry() });
    await runHook("content:afterDelete", env, { collection: "articles", id: ENTRY_ID, permanent: true });

    const url = `https://${APP_ID}.algolia.net/1/indexes/articles_prod/${ENTRY_ID}`;
    expect(env.calls.map((call) => `${call.init?.method} ${call.url}`)).toEqual([
      `PUT ${url}`,
      `PUT ${url}`,
      `DELETE ${url}`,
      `DELETE ${url}`,
    ]);
    const body = JSON.parse(String(env.calls[0]?.init?.body));
    expect(body).toMatchObject({
      objectID: ENTRY_ID,
      title: "Launch",
      slug: "launch",
      url: "https://example.com/articles/launch",
      locale: "en",
      collection: "articles",
      excerpt: "Hello world",
    });
    const headers = new Headers(env.calls[0]?.init?.headers);
    expect(headers.get("x-algolia-api-key")).toBe(WRITE_KEY);
    expect(headers.get("x-algolia-application-id")).toBe(APP_ID);
    expect(JSON.stringify(body)).not.toContain(WRITE_KEY);
  });

  it("logs an Algolia error and still finishes the save", async () => {
    const env = harness({
      fetchImpl: async () => new Response("nope", { status: 500 }),
    });
    await expect(
      runHook("content:afterPublish", env, { collection: "articles", content: entry() }),
    ).resolves.toBeUndefined();
    expect(env.warnings).toContain("Algolia index update failed");
  });

  it("reindexes one page of published entries and stores the cursor", async () => {
    const env = harness();
    const list = viList();
    env.ctx.content!.list = list.list;
    const first = await reindexStep(env.ctx);
    expect(first.done).toBe(false);
    expect(first.indexed).toBe(1);
    expect(await env.ctx.kv.get("state:reindex")).toEqual({
      collection: "articles",
      cursor: "next",
    });
    expect(list.queries[0]).toEqual({
      where: { status: "published" },
      limit: 20,
      cursor: undefined,
    });

    const second = await reindexStep(env.ctx);
    expect(second.done).toBe(true);
    expect(await env.ctx.kv.get("state:reindex")).toBeNull();
  });
});

function viList() {
  const queries: unknown[] = [];
  let page = 0;
  return {
    queries,
    async list(_collection: string, options: unknown) {
      queries.push(options);
      page += 1;
      if (page === 1) return { items: [entry()], cursor: "next", hasMore: true };
      return { items: [], cursor: undefined, hasMore: false };
    },
  };
}
