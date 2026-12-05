import { describe, expect, it } from "vitest";

import { ANALYTICS_KEY_REQUIRED, handleAnalytics, searchWindow } from "../src/analytics.js";
import { APP_ID, QUERY_KEY, WRITE_KEY, harness, route } from "./helpers.js";

const ANALYTICS_KEY = "analytics-key-test-value";

function withAnalytics(indexes = [{ collection: "articles", indexName: "articles_prod", enabled: true }]) {
  return harness({
    settings: {
      appId: APP_ID,
      writeApiKey: WRITE_KEY,
      queryApiKey: QUERY_KEY,
      analyticsApiKey: ANALYTICS_KEY,
      analyticsRegion: "de",
      indexes,
    },
    fetchImpl: async (url) => {
      if (url.includes("analytics.de.algolia.com")) {
        return Response.json({
          count: 4,
          dates: [
            { date: "2026-12-05", count: 3, analyticsApiKey: ANALYTICS_KEY },
            { date: "2026-12-04", count: 1 },
            { date: "not-a-day", count: 9 },
            { date: "2026-12-03", count: -1 },
          ],
        });
      }
      return Response.json({ nbHits: 38, exhaustive: { nbHits: true } });
    },
  });
}

describe("analytics", () => {
  it("asks for an analytics key and does not call Algolia when the key is missing", async () => {
    const env = harness();
    const status = await handleAnalytics(route(env.ctx, {}));
    const window = searchWindow(8);
    expect(status).toEqual({
      configured: false,
      message: ANALYTICS_KEY_REQUIRED,
      region: null,
      rangeDays: 8,
      interval: "day",
      startDate: window.startDate,
      endDate: window.endDate,
      indexes: [],
    });
    expect(env.calls).toEqual([]);
  });

  it("reads record and search counts without returning keys", async () => {
    const env = withAnalytics();
    const status = await handleAnalytics(route(env.ctx, {}));
    const queryCall = env.calls.find((call) => call.url.endsWith("/query"));
    const analyticsCall = env.calls.find((call) => call.url.includes("analytics.de.algolia.com"));
    expect(queryCall?.url).toBe(`https://${APP_ID}-dsn.algolia.net/1/indexes/articles_prod/query`);
    expect(JSON.parse(String(queryCall?.init?.body))).toMatchObject({
      query: "",
      hitsPerPage: 0,
      analytics: false,
    });
    expect(new Headers(queryCall?.init?.headers).get("x-algolia-api-key")).toBe(QUERY_KEY);
    const window = searchWindow(8);
    expect(analyticsCall?.url).toBe(
      `https://analytics.de.algolia.com/2/searches/count?index=articles_prod&startDate=${window.startDate}&endDate=${window.endDate}`,
    );
    expect(new Headers(analyticsCall?.init?.headers).get("x-algolia-api-key")).toBe(ANALYTICS_KEY);
    expect(status).toEqual({
      configured: true,
      message: null,
      region: "de",
      rangeDays: 8,
      interval: "day",
      startDate: window.startDate,
      endDate: window.endDate,
      indexes: [
        {
          indexName: "articles_prod",
          collections: ["articles"],
          records: 38,
          recordsApproximate: false,
          searches: 4,
          days: [
            { date: "2026-12-04", count: 1 },
            { date: "2026-12-05", count: 3 },
          ],
          error: null,
        },
      ],
    });
    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain(ANALYTICS_KEY);
    expect(serialized).not.toContain(QUERY_KEY);
    expect(serialized).not.toContain(WRITE_KEY);
  });

  it("counts a shared index once", async () => {
    const env = withAnalytics([
      { collection: "articles", indexName: "posts", enabled: true },
      { collection: "pages", indexName: "posts", enabled: true },
    ]);
    const status = await handleAnalytics(route(env.ctx, {}));
    expect(status.indexes).toEqual([
      expect.objectContaining({ indexName: "posts", collections: ["articles", "pages"], records: 38, searches: 4 }),
    ]);
    expect(env.calls.filter((call) => call.url.includes("analytics."))).toHaveLength(1);
    expect(env.calls.filter((call) => call.url.endsWith("/query"))).toHaveLength(1);
  });

  it("requests a 30 day window and adds the days into weeks", async () => {
    const env = harness({
      settings: {
        appId: APP_ID,
        writeApiKey: WRITE_KEY,
        queryApiKey: QUERY_KEY,
        analyticsApiKey: ANALYTICS_KEY,
        analyticsRegion: "us",
        indexes: [{ collection: "articles", indexName: "posts", enabled: true }],
      },
      fetchImpl: async (url) => {
        if (url.includes("analytics.us.algolia.com")) {
          return Response.json({
            count: 9,
            dates: [
              { date: "2026-11-30", count: 2 },
              { date: "2026-12-01", count: 3 },
              { date: "2026-12-07", count: 4 },
            ],
          });
        }
        return Response.json({ nbHits: 38, exhaustive: { nbHits: true } });
      },
    });
    const status = await handleAnalytics(route(env.ctx, { days: "30", interval: "week" }));
    const window = searchWindow(30);
    const analyticsCall = env.calls.find((call) => call.url.includes("analytics.us.algolia.com"));
    expect(analyticsCall?.url).toBe(
      `https://analytics.us.algolia.com/2/searches/count?index=posts&startDate=${window.startDate}&endDate=${window.endDate}`,
    );
    expect(status.rangeDays).toBe(30);
    expect(status.interval).toBe("week");
    expect(status.indexes[0]?.days).toEqual([
      { date: "2026-11-30", count: 5 },
      { date: "2026-12-07", count: 4 },
    ]);
  });

  it("adds days into months and ignores an unknown range", async () => {
    const env = withAnalytics();
    const status = await handleAnalytics(route(env.ctx, { days: "365", interval: "month" }));
    expect(status.rangeDays).toBe(8);
    expect(status.interval).toBe("month");
    expect(status.indexes[0]?.days).toEqual([{ date: "2026-12", count: 4 }]);
  });
});
