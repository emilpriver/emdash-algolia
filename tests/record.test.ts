import { describe, expect, it } from "vitest";

import { buildRecord, fieldsFor } from "../src/record.js";
import { collection, entry, field } from "./helpers.js";

describe("buildRecord", () => {
  it("keeps a short plain-text excerpt and syncs cover_url from an image field", () => {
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
      cover_url: "https://cdn.example/hero.jpg",
    });
    expect(record.excerpt).not.toContain("cdn.example");
  });

  it("resolves EmDash featured_image storageKey against site URL", () => {
    const posts = {
      ...collection("posts"),
      fields: [
        field("title", "string"),
        field("featured_image", "image"),
        field("content", "portableText"),
      ],
    };
    const post = entry({
      type: "posts",
      data: {
        title: "Elixir: Introduction",
        content: [{ _type: "block", children: [{ _type: "span", text: "Intro" }] }],
        featured_image: {
          provider: "local",
          id: "01M4DRXZ9F8N9MDK6TY5HSXS5K",
          filename: "elixir.png",
          meta: { storageKey: "0W8HY65PPMW6MW3PXM9DWQZGYT.png" },
        },
      },
    });
    const record = buildRecord(
      post,
      "posts",
      "https://priver.dev/blog/elixir-introduction",
      fieldsFor(posts),
      "https://priver.dev/",
    );
    expect(record.cover_url).toBe(
      "https://priver.dev/_emdash/api/media/file/0W8HY65PPMW6MW3PXM9DWQZGYT.png",
    );
  });

  it("omits cover_url when the entry has no cover image", () => {
    const withoutCover = entry({
      data: {
        title: "No Cover",
        body: [{ _type: "block", children: [{ _type: "span", text: "Plain text" }] }],
      },
    });
    const record = buildRecord(
      withoutCover,
      "articles",
      "https://example.com/articles/no-cover",
      fieldsFor(collection("articles")),
    );
    expect("cover_url" in record).toBe(false);
  });

  it("ignores unsafe non-http cover URLs", () => {
    const unsafe = entry({
      data: {
        title: "Unsafe",
        body: [{ _type: "block", children: [{ _type: "span", text: "Plain text" }] }],
        hero: { src: "javascript:alert(1)" },
      },
    });
    const record = buildRecord(
      unsafe,
      "articles",
      "https://example.com/articles/unsafe",
      fieldsFor(collection("articles")),
    );
    expect("cover_url" in record).toBe(false);
  });
});
