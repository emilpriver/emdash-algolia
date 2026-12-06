import { PluginSettingEncryptionError } from "emdash";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WRITE_KEY, APP_ID, QUERY_KEY, configuredIndexes } from "./helpers.js";

const getPluginSettings = vi.hoisted(() => vi.fn());

vi.mock("emdash", () => {
  class PluginSettingEncryptionError extends Error {
    readonly code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
      this.name = "PluginSettingEncryptionError";
    }
  }
  return { getPluginSettings, PluginSettingEncryptionError };
});

import {
  AlgoliaNotConfiguredError,
  CollectionNotIndexedError,
  search,
  SearchInputError,
} from "../src/search.js";

describe("search", () => {
  beforeEach(() => {
    getPluginSettings.mockReset();
    vi.unstubAllGlobals();
  });

  it("queries the enabled index with the stored query key and returns hits only", async () => {
    getPluginSettings.mockResolvedValue({
      appId: APP_ID,
      writeApiKey: WRITE_KEY,
      queryApiKey: QUERY_KEY,
      indexes: configuredIndexes(),
    });
    const fetchImpl = vi.fn(async () =>
      Response.json({
        hits: [
          {
            objectID: "01HCONTENTID00000000000000",
            title: "Launch",
            slug: "launch",
            url: "https://example.com/articles/launch",
            locale: "en",
            updatedAt: "2026-01-02T00:00:00.000Z",
            collection: "articles",
            excerpt: "Hello world",
            cover_url: "https://example.com/_emdash/api/media/file/cover.png",
            queryApiKey: QUERY_KEY,
            _highlightResult: { title: { value: WRITE_KEY } },
          },
        ],
        nbHits: 1,
        page: 0,
        hitsPerPage: 10,
        nbPages: 1,
      }),
    );
    vi.stubGlobal("fetch", fetchImpl);

    const result = await search({ collection: "articles", query: "launch" });
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://${APP_ID}-dsn.algolia.net/1/indexes/articles_prod/query`);
    expect(new Headers(init.headers).get("x-algolia-api-key")).toBe(QUERY_KEY);
    expect(new Headers(init.headers).get("x-algolia-api-key")).not.toBe(WRITE_KEY);
    expect(result).toEqual({
      hits: [
        {
          objectID: "01HCONTENTID00000000000000",
          title: "Launch",
          slug: "launch",
          url: "https://example.com/articles/launch",
          locale: "en",
          updatedAt: "2026-01-02T00:00:00.000Z",
          collection: "articles",
          excerpt: "Hello world",
          cover_url: "https://example.com/_emdash/api/media/file/cover.png",
        },
      ],
      nbHits: 1,
      page: 0,
      hitsPerPage: 10,
      nbPages: 1,
    });
    expect(JSON.stringify(result)).not.toContain(WRITE_KEY);
    expect(JSON.stringify(result)).not.toContain(QUERY_KEY);
  });

  it("rejects an unknown collection before calling Algolia", async () => {
    getPluginSettings.mockResolvedValue({
      appId: APP_ID,
      writeApiKey: WRITE_KEY,
      queryApiKey: QUERY_KEY,
      indexes: configuredIndexes(),
    });
    const fetchImpl = vi.fn();
    vi.stubGlobal("fetch", fetchImpl);
    await expect(search({ collection: "pages", query: "launch" })).rejects.toBeInstanceOf(
      CollectionNotIndexedError,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("caps hitsPerPage and refuses to run in the browser", async () => {
    getPluginSettings.mockResolvedValue({
      appId: APP_ID,
      writeApiKey: WRITE_KEY,
      queryApiKey: QUERY_KEY,
      indexes: configuredIndexes(),
    });
    await expect(search({ collection: "articles", query: "launch", hitsPerPage: 100 })).rejects.toBeInstanceOf(
      SearchInputError,
    );
    vi.stubGlobal("window", {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ hits: [], nbHits: 0, page: 0, hitsPerPage: 8, nbPages: 0 })),
    );
    await expect(search({ collection: "articles", query: "launch" })).resolves.toMatchObject({ hits: [] });
    vi.stubGlobal("document", {});
    await expect(search({ collection: "articles", query: "launch" })).rejects.toThrow(
      /only run on the server/,
    );
  });

  it("hides a settings decryption failure", async () => {
    getPluginSettings.mockRejectedValue(
      new PluginSettingEncryptionError("PLUGIN_SETTING_DECRYPTION_FAILED", "failed"),
    );
    await expect(search({ collection: "articles", query: "launch" })).rejects.toBeInstanceOf(
      AlgoliaNotConfiguredError,
    );
  });
});
