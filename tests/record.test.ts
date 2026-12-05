import { describe, expect, it } from "vitest";

import { buildRecord, fieldsFor } from "../src/record.js";
import { collection, entry } from "./helpers.js";

describe("buildRecord", () => {
  it("keeps a short plain-text body and leaves image fields out", () => {
    const record = buildRecord(
      entry(),
      "articles",
      "https://example.com/articles/launch",
      fieldsFor(collection("articles")),
    );
    expect(record).toEqual({
      objectID: entry().id,
      title: "Launch",
      slug: "launch",
      url: "https://example.com/articles/launch",
      locale: "en",
      updatedAt: "2026-01-02T00:00:00.000Z",
      collection: "articles",
      excerpt: "Hello world",
    });
    expect(JSON.stringify(record)).not.toContain("cdn.example");
  });
});
