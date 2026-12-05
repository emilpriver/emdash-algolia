export {
  AlgoliaNotConfiguredError,
  AlgoliaRequestError,
  CollectionNotIndexedError,
  SearchInputError,
} from "./errors.js";
export type { SearchHit, SearchQuery, SearchResult } from "./search-types.js";

export function search(): never {
  throw new Error("emdash-algolia/search can only run on the server");
}
