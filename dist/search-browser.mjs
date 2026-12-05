import { i as SearchInputError, n as AlgoliaRequestError, r as CollectionNotIndexedError, t as AlgoliaNotConfiguredError } from "./errors-DAv_qqYB.mjs";
// src/search-browser.ts
function search() {
	throw new Error("emdash-algolia/search can only run on the server");
}
export { AlgoliaNotConfiguredError, AlgoliaRequestError, CollectionNotIndexedError, SearchInputError, search };
