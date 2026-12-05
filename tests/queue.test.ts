import { afterEach, describe, expect, it, vi } from "vitest";

import { createPlugin, emdashAlgolia } from "../src/index.js";
import { configureQueue, type IndexMessage } from "../src/queue.js";
import { handleReconcile } from "../src/reconcile.js";
import { handleSyncStatus, startSync, stopSync } from "../src/sync-job.js";
import { APP_ID, ENTRY_ID, WRITE_KEY, entry, harness, route } from "./helpers.js";

const QUEUE = "ALGOLIA_SYNC";
const SECOND_ID = "01HCONTENTID00000000000001";
const { env } = vi.hoisted(() => ({ env: {} as Record<string, unknown> }));

vi.mock("../src/queue-env.js", () => ({ env }));

function useQueue(sendBatch?: IndexQueueSend): IndexMessage[] {
  const bodies: IndexMessage[] = [];
  const queue = {
    async sendBatch(messages: Array<{ body: IndexMessage }>) {
      if (sendBatch) await sendBatch(messages);
      for (const message of messages) bodies.push(message.body);
    },
  };
  configureQueue(QUEUE);
  env[QUEUE] = queue;
  return bodies;
}

type IndexQueueSend = (messages: Array<{ body: IndexMessage }>) => Promise<void>;

async function runHook(
  name: "content:afterSave" | "content:afterPublish" | "content:afterUnpublish" | "content:afterDelete",
  env: ReturnType<typeof harness>,
  event: { collection: string; content?: ReturnType<typeof entry>; id?: string; permanent?: boolean },
) {
  const hook = createPlugin({ queue: QUEUE }).hooks[name];
  if (!hook) throw new Error(`missing ${name}`);
  const payload =
    name === "content:afterDelete"
      ? { id: event.id ?? ENTRY_ID, collection: event.collection, permanent: event.permanent ?? false }
      : { content: event.content ?? entry(), collection: event.collection, isNew: false };
  await (hook.handler as (event: unknown, ctx: typeof env.ctx) => Promise<void>)(payload, env.ctx);
}

function seedRun(env: ReturnType<typeof harness>, enqueued: number) {
  return env.ctx.kv.set("state:sync", {
    id: "run-1",
    status: "running",
    mode: "queue",
    collection: "articles",
    cursor: null,
    indexed: 0,
    failed: 0,
    enqueued,
    listing: "done",
    queuedChunks: ["articles:_"],
    countedChunks: [],
    message: `Queued ${enqueued}. Indexed 0.`,
    startedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  });
}

afterEach(() => {
  delete env[QUEUE];
  vi.useRealTimers();
});

describe("queue sync", () => {
  it("requires a queue name", () => {
    expect(() => emdashAlgolia({ queue: "  " })).toThrow(/queue name/);
    expect(emdashAlgolia({ queue: " ALGOLIA_SYNC " }).options).toEqual({ queue: "ALGOLIA_SYNC" });
  });

  it("keeps the reconcile route private to plugin managers", () => {
    expect(createPlugin({ queue: QUEUE }).routes.reconcile?.permission).toBe("plugins:manage");
  });

  it("sends a published entry to the queue instead of writing Algolia", async () => {
    const env = harness();
    const bodies = useQueue();
    await runHook("content:afterPublish", env, { collection: "articles", content: entry() });
    await runHook("content:afterUnpublish", env, { collection: "articles", content: entry() });
    expect(bodies).toEqual([
      { collection: "articles", ids: [ENTRY_ID], runId: null, chunkId: ENTRY_ID },
      { collection: "articles", ids: [ENTRY_ID], runId: null, chunkId: ENTRY_ID },
    ]);
    expect(env.calls).toEqual([]);
    expect(JSON.stringify(bodies)).not.toContain("Launch");
    expect(JSON.stringify(bodies)).not.toContain(WRITE_KEY);
  });

  it("writes Algolia directly when the queue send fails", async () => {
    const env = harness();
    useQueue(async () => {
      throw new Error("queue down");
    });
    await runHook("content:afterPublish", env, { collection: "articles", content: entry() });
    expect(env.calls.map((call) => call.init?.method)).toEqual(["PUT"]);
    expect(env.warnings).toContain("Algolia queue send failed");
  });

  it("lists published ids onto the queue and lets the consumer finish the run", async () => {
    const env = harness();
    const bodies = useQueue();
    let page = 0;
    env.ctx.content!.list = async () => {
      page += 1;
      if (page === 1) {
        return {
          items: [entry({ status: "draft", id: "draft-id" }), entry()],
          cursor: "next",
          hasMore: true,
        };
      }
      return { items: [entry({ id: SECOND_ID, slug: "second" })], cursor: undefined, hasMore: false };
    };
    env.ctx.content!.get = async (_collection, id) => {
      if (id === ENTRY_ID) return entry();
      if (id === SECOND_ID) return entry({ id: SECOND_ID, slug: "second" });
      return null;
    };

    const started = await startSync(env.ctx);
    expect(started.status).toBe("running");
    expect(started.indexed).toBe(0);
    expect(started.message).toContain("Queued 2.");
    expect(env.calls).toEqual([]);
    expect(env.cron.tasks.size).toBe(0);
    expect(bodies.map((body) => body.ids)).toEqual([[ENTRY_ID], [SECOND_ID]]);
    expect(bodies.every((body) => body.runId === started.id)).toBe(true);
    expect(JSON.stringify(bodies)).not.toContain("draft-id");

    const firstBody = bodies[0];
    const secondBody = bodies[1];
    if (!firstBody || !secondBody) throw new Error("missing queue message");
    await handleReconcile(route(env.ctx, firstBody));
    await handleReconcile(route(env.ctx, firstBody));
    const mid = await handleSyncStatus(route(env.ctx, {}));
    expect(mid).toMatchObject({ status: "running", indexed: 1 });
    expect(env.calls).toHaveLength(2);

    await handleReconcile(route(env.ctx, secondBody));
    const finished = await handleSyncStatus(route(env.ctx, {}));
    expect(finished.status).toBe("done");
    expect(finished.indexed).toBe(2);
    expect(finished.message).toContain("Sync is complete.");
    expect(env.calls.map((call) => call.url)).toEqual([
      `https://${APP_ID}.algolia.net/1/indexes/articles_prod/batch`,
      `https://${APP_ID}.algolia.net/1/indexes/articles_prod/batch`,
      `https://${APP_ID}.algolia.net/1/indexes/articles_prod/batch`,
    ]);
    expect(JSON.stringify(finished)).not.toContain(WRITE_KEY);

    const callsAfter = env.calls.length;
    await handleReconcile(route(env.ctx, firstBody));
    expect(env.calls.length).toBe(callsAfter);
  });

  it("stops accepting queued work for a cancelled run", async () => {
    const env = harness();
    const bodies = useQueue();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T00:00:00.000Z"));
    let page = 0;
    env.ctx.content!.list = async () => {
      page += 1;
      if (page === 2) vi.setSystemTime(new Date("2026-12-05T00:00:04.000Z"));
      return {
        items: [entry({ id: page === 1 ? ENTRY_ID : SECOND_ID })],
        cursor: `c${page}`,
        hasMore: true,
      };
    };

    const started = await startSync(env.ctx);
    expect(started.status).toBe("running");
    expect(env.calls).toEqual([]);
    expect(env.cron.tasks.has("sync")).toBe(true);
    expect(bodies.length).toBeGreaterThan(0);

    const stopped = await stopSync(env.ctx);
    expect(stopped.status).toBe("cancelled");
    await handleReconcile(route(env.ctx, bodies[0]));
    expect(env.calls).toEqual([]);
  });

  it("counts a chunk once and records a final Algolia failure", async () => {
    const env = harness();
    await seedRun(env, 1);
    env.ctx.content!.get = async () => entry();
    const body: IndexMessage = {
      collection: "articles",
      ids: [ENTRY_ID],
      runId: "run-1",
      chunkId: "articles:_",
    };
    const first = await handleReconcile(route(env.ctx, body));
    expect(first).toEqual({ indexed: 1, failed: 0 });
    await handleReconcile(route(env.ctx, body));
    const status = await env.ctx.kv.get<{ indexed: number; status: string }>("state:sync");
    expect(status).toMatchObject({ indexed: 1, status: "done" });

    const failing = harness({ fetchImpl: async () => new Response("nope", { status: 500 }) });
    await seedRun(failing, 1);
    failing.ctx.content!.get = async () => entry();
    await expect(handleReconcile(route(failing.ctx, body))).rejects.toThrow();
    expect(failing.warnings).toContain("Algolia reconcile failed");
    const open = await failing.ctx.kv.get<{ status: string; failed: number }>("state:sync");
    expect(open).toMatchObject({ status: "running", failed: 0 });

    const finalRequest = new Request("https://plugin.test/", {
      headers: { "x-emdash-algolia-final": "1" },
    });
    const final = await handleReconcile({ ...route(failing.ctx, body), request: finalRequest });
    expect(final).toEqual({ indexed: 0, failed: 1 });
    const closed = await failing.ctx.kv.get<{ status: string; failed: number }>("state:sync");
    expect(closed).toMatchObject({ status: "done", failed: 1 });
    expect(JSON.stringify(final)).not.toContain(WRITE_KEY);
  });

  it("drops an invalid queue message without calling Algolia", async () => {
    const env = harness();
    const result = await handleReconcile(route(env.ctx, { collection: "nope", ids: [], runId: null, chunkId: "x" }));
    expect(result).toEqual({ indexed: 0, failed: 0 });
    expect(env.calls).toEqual([]);
  });
});
