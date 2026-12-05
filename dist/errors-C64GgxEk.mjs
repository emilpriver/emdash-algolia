// src/errors.ts
var SearchInputError = class extends Error {
	name = "SearchInputError";
	constructor(message) {
		super(message);
	}
};
var AlgoliaNotConfiguredError = class extends Error {
	name = "AlgoliaNotConfiguredError";
	constructor() {
		super("Algolia is not configured. Save an Application ID, Write API key, and Query API key in the Algolia plugin settings.");
	}
};
var CollectionNotIndexedError = class extends Error {
	name = "CollectionNotIndexedError";
	collection;
	constructor(collection) {
		super(`Collection "${collection}" is not synced to Algolia.`);
		this.collection = collection;
	}
};
var AlgoliaRequestError = class extends Error {
	name = "AlgoliaRequestError";
	status;
	constructor(status, message) {
		super(message);
		this.status = status;
	}
};
export { SearchInputError as i, AlgoliaRequestError as n, CollectionNotIndexedError as r, AlgoliaNotConfiguredError as t };
