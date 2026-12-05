import { PluginSettingEncryptionError, getPluginSettings } from "emdash";
import { E as searchConfigFromSettings, n as normalizeSearchQuery, r as runSearch, s as PLUGIN_ID } from "./algolia-BHh5b7bP.mjs";
import { i as SearchInputError, n as AlgoliaRequestError, r as CollectionNotIndexedError, t as AlgoliaNotConfiguredError } from "./errors-C64GgxEk.mjs";
// src/server-guard.ts
function assertServer() {
	if (import.meta.env?.SSR === false || typeof globalThis.window !== "undefined") throw new Error("emdash-algolia/search can only run on the server");
}
// src/search.ts
async function search(input) {
	assertServer();
	normalizeSearchQuery(input);
	let stored;
	try {
		stored = await getPluginSettings(PLUGIN_ID);
	} catch (error) {
		if (error instanceof PluginSettingEncryptionError) throw new AlgoliaNotConfiguredError();
		throw error;
	}
	const config = searchConfigFromSettings(stored);
	if (!config) throw new AlgoliaNotConfiguredError();
	return runSearch(config, input, (url, init) => globalThis.fetch(url, init));
}
export { AlgoliaNotConfiguredError, AlgoliaRequestError, CollectionNotIndexedError, SearchInputError, search };
