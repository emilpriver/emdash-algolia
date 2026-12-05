export class SearchInputError extends Error {
  override readonly name = "SearchInputError";

  constructor(message: string) {
    super(message);
  }
}

export class AlgoliaNotConfiguredError extends Error {
  override readonly name = "AlgoliaNotConfiguredError";

  constructor() {
    super(
      "Algolia is not configured. Save an Application ID, Write API key, and Query API key in the Algolia plugin settings.",
    );
  }
}

export class CollectionNotIndexedError extends Error {
  override readonly name = "CollectionNotIndexedError";
  readonly collection: string;

  constructor(collection: string) {
    super(`Collection "${collection}" is not synced to Algolia.`);
    this.collection = collection;
  }
}

export class AlgoliaRequestError extends Error {
  override readonly name = "AlgoliaRequestError";
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
