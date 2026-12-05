import { getPluginSettings, PluginSettingEncryptionError } from "emdash";

import { normalizeSearchQuery, runSearch } from "./algolia.js";
import type { SearchQuery, SearchResult } from "./search-types.js";
import { PLUGIN_ID } from "./constants.js";
import { AlgoliaNotConfiguredError } from "./errors.js";
import { searchConfigFromSettings } from "./settings.js";
import { assertServer } from "./server-guard.js";

export {
  AlgoliaNotConfiguredError,
  AlgoliaRequestError,
  CollectionNotIndexedError,
  SearchInputError,
} from "./errors.js";
export type { SearchHit, SearchQuery, SearchResult } from "./search-types.js";

export async function search(input: SearchQuery): Promise<SearchResult> {
  assertServer();
  normalizeSearchQuery(input);
  let stored: Record<string, unknown>;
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
