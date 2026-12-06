declare class SearchInputError extends Error {
  readonly name = "SearchInputError";
  constructor(message: string);
}
declare class AlgoliaNotConfiguredError extends Error {
  readonly name = "AlgoliaNotConfiguredError";
  constructor();
}
declare class CollectionNotIndexedError extends Error {
  readonly name = "CollectionNotIndexedError";
  readonly collection: string;
  constructor(collection: string);
}
declare class AlgoliaRequestError extends Error {
  readonly name = "AlgoliaRequestError";
  readonly status: number;
  constructor(status: number, message: string);
}
interface SearchQuery {
  collection: string;
  query: string;
  page?: number;
  hitsPerPage?: number;
}
interface SearchHit {
  objectID: string;
  title: string;
  slug: string;
  url: string | null;
  locale: string | null;
  updatedAt: string | null;
  collection: string;
  excerpt: string;
  cover_url?: string;
}
interface SearchResult {
  hits: SearchHit[];
  nbHits: number;
  page: number;
  hitsPerPage: number;
  nbPages: number;
}
export { AlgoliaRequestError as a, AlgoliaNotConfiguredError as i, SearchQuery as n, CollectionNotIndexedError as o, SearchResult as r, SearchInputError as s, SearchHit as t };