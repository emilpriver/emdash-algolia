import {
  AlgoliaNotConfiguredError,
  AlgoliaRequestError,
  CollectionNotIndexedError,
  SearchInputError,
} from "./errors.js";
import type { AlgoliaConfig } from "./settings.js";
import { indexFor } from "./settings.js";
import type { AlgoliaRecord } from "./record.js";
import {
  DEFAULT_HITS_PER_PAGE,
  MAX_HITS_PER_PAGE,
  MAX_PAGE,
  MAX_QUERY_LENGTH,
} from "./constants.js";
import type { SearchHit, SearchQuery, SearchResult } from "./search-types.js";
import { isAppId, isIndexName, isObjectId, isRecord, redact } from "./values.js";

export type { SearchHit, SearchQuery, SearchResult };

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const RETRIEVED = [
  "objectID",
  "title",
  "slug",
  "url",
  "locale",
  "updatedAt",
  "collection",
  "excerpt",
  "cover_url",
];

export function createAlgoliaClient(appId: string, apiKey: string, fetchImpl: FetchLike) {
  if (!isAppId(appId)) {
    throw new SearchInputError("Application ID must contain only letters and numbers.");
  }

  const writeOrigin = `https://${appId}.algolia.net`;
  const searchOrigin = `https://${appId}-dsn.algolia.net`;

  const send = async (origin: string, path: string, init: RequestInit) => {
    const response = await fetchImpl(`${origin}${path}`, {
      ...init,
      redirect: "manual",
      headers: {
        "content-type": "application/json",
        "x-algolia-application-id": appId,
        "x-algolia-api-key": apiKey,
      },
    });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel().catch(() => undefined);
      throw new AlgoliaRequestError(response.status, `Algolia responded with HTTP ${response.status}.`);
    }
    if (!response.ok) {
      const body = redact(await response.text(), apiKey).slice(0, 180);
      throw new AlgoliaRequestError(
        response.status,
        body
          ? `Algolia responded with HTTP ${response.status}: ${body}`
          : `Algolia responded with HTTP ${response.status}.`,
      );
    }
    return response;
  };

  const request = async (indexName: string, objectID: string, init: RequestInit) => {
    if (!isIndexName(indexName)) {
      throw new SearchInputError("Algolia index name is invalid.");
    }
    const path = `/1/indexes/${encodeURIComponent(indexName)}/${encodeURIComponent(objectID)}`;
    return send(writeOrigin, path, init);
  };

  return {
    async saveObject(indexName: string, record: AlgoliaRecord): Promise<void> {
      const response = await request(indexName, record.objectID, {
        method: "PUT",
        body: JSON.stringify(record),
      });
      await response.arrayBuffer();
    },
    async saveObjects(indexName: string, records: AlgoliaRecord[]): Promise<void> {
      if (records.length === 0) return;
      if (!isIndexName(indexName)) {
        throw new SearchInputError("Algolia index name is invalid.");
      }
      const response = await send(writeOrigin, `/1/indexes/${encodeURIComponent(indexName)}/batch`, {
        method: "POST",
        body: JSON.stringify({
          requests: records.map((record) => ({ action: "updateObject", body: record })),
        }),
      });
      await response.arrayBuffer();
    },
    async deleteObject(indexName: string, objectID: string): Promise<void> {
      const response = await request(indexName, objectID, { method: "DELETE" });
      await response.arrayBuffer();
    },
    async hasObject(indexName: string, objectID: string): Promise<boolean> {
      if (!isIndexName(indexName)) {
        throw new SearchInputError("Algolia index name is invalid.");
      }
      if (!isObjectId(objectID)) {
        throw new SearchInputError("Algolia object id is invalid.");
      }
      const response = await fetchImpl(
        `${searchOrigin}/1/indexes/${encodeURIComponent(indexName)}/${encodeURIComponent(objectID)}`,
        {
          method: "GET",
          redirect: "manual",
          headers: {
            accept: "application/json",
            "x-algolia-application-id": appId,
            "x-algolia-api-key": apiKey,
          },
        },
      );
      if (response.status === 404) {
        await response.body?.cancel().catch(() => undefined);
        return false;
      }
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel().catch(() => undefined);
        throw new AlgoliaRequestError(response.status, `Algolia responded with HTTP ${response.status}.`);
      }
      if (!response.ok) {
        const body = redact(await response.text(), apiKey).slice(0, 180);
        throw new AlgoliaRequestError(
          response.status,
          body
            ? `Algolia responded with HTTP ${response.status}: ${body}`
            : `Algolia responded with HTTP ${response.status}.`,
        );
      }
      await response.body?.cancel().catch(() => undefined);
      return true;
    },
    async search(indexName: string, body: Record<string, unknown>): Promise<unknown> {
      if (!isIndexName(indexName)) {
        throw new SearchInputError("Algolia index name is invalid.");
      }
      const response = await send(searchOrigin, `/1/indexes/${encodeURIComponent(indexName)}/query`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      return response.json();
    },
  };
}

export type AlgoliaClient = ReturnType<typeof createAlgoliaClient>;

export function normalizeSearchQuery(input: SearchQuery): {
  collection: string;
  query: string;
  page: number;
  hitsPerPage: number;
} {
  if (typeof input.collection !== "string" || input.collection.trim() === "") {
    throw new SearchInputError("collection is required.");
  }
  if (typeof input.query !== "string" || input.query.length > MAX_QUERY_LENGTH) {
    throw new SearchInputError(`query must be a string of at most ${MAX_QUERY_LENGTH} characters.`);
  }
  const page = input.page ?? 0;
  if (!Number.isInteger(page) || page < 0 || page > MAX_PAGE) {
    throw new SearchInputError(`page must be an integer from 0 to ${MAX_PAGE}.`);
  }
  const hitsPerPage = input.hitsPerPage ?? DEFAULT_HITS_PER_PAGE;
  if (!Number.isInteger(hitsPerPage) || hitsPerPage < 1 || hitsPerPage > MAX_HITS_PER_PAGE) {
    throw new SearchInputError(`hitsPerPage must be an integer from 1 to ${MAX_HITS_PER_PAGE}.`);
  }
  return { collection: input.collection.trim(), query: input.query, page, hitsPerPage };
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function hitFrom(value: unknown, fallbackCollection: string): SearchHit | null {
  if (!isRecord(value) || typeof value.objectID !== "string") return null;
  const coverUrl =
    typeof value.cover_url === "string" && value.cover_url.trim().length > 0
      ? value.cover_url
      : undefined;
  return {
    objectID: value.objectID,
    title: typeof value.title === "string" ? value.title : "",
    slug: typeof value.slug === "string" ? value.slug : "",
    url: stringOrNull(value.url),
    locale: stringOrNull(value.locale),
    updatedAt: stringOrNull(value.updatedAt),
    collection: typeof value.collection === "string" ? value.collection : fallbackCollection,
    excerpt: typeof value.excerpt === "string" ? value.excerpt : "",
    ...(coverUrl ? { cover_url: coverUrl } : {}),
  };
}

function count(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export async function runSearch(
  config: AlgoliaConfig,
  input: SearchQuery,
  fetchImpl: FetchLike,
): Promise<SearchResult> {
  const query = normalizeSearchQuery(input);
  const indexName = indexFor(config, query.collection);
  if (!indexName) throw new CollectionNotIndexedError(query.collection);
  if (config.queryApiKey.length === 0) throw new AlgoliaNotConfiguredError();
  const client = createAlgoliaClient(config.appId, config.queryApiKey, fetchImpl);
  const payload = await client.search(indexName, {
    query: query.query,
    page: query.page,
    hitsPerPage: query.hitsPerPage,
    attributesToRetrieve: RETRIEVED,
    attributesToHighlight: [],
  });
  const body = isRecord(payload) ? payload : {};
  const hits = Array.isArray(body.hits)
    ? body.hits.flatMap((hit) => {
        const parsed = hitFrom(hit, query.collection);
        return parsed ? [parsed] : [];
      })
    : [];
  return {
    hits,
    nbHits: count(body.nbHits, hits.length),
    page: count(body.page, query.page),
    hitsPerPage: count(body.hitsPerPage, query.hitsPerPage),
    nbPages: count(body.nbPages, hits.length > 0 ? 1 : 0),
  };
}
