import { extractSearchableFields, type CollectionSchemaInfo } from "emdash";

import { EXCERPT_LENGTH, TEXT_FIELD_TYPES, TITLE_LENGTH } from "./constants.js";
import { isObjectId, isRecord, truncate } from "./values.js";

export interface AlgoliaRecord {
  objectID: string;
  title: string;
  slug: string;
  url: string | null;
  locale: string | null;
  updatedAt: string | null;
  collection: string;
  excerpt: string;
}

export interface IndexableEntry {
  id: string;
  slug: string | null;
  locale: string | null;
  updatedAt: string | null;
  data: Record<string, unknown>;
}

export function entryFromContent(content: {
  id?: unknown;
  slug?: unknown;
  locale?: unknown;
  updatedAt?: unknown;
  data?: unknown;
}): IndexableEntry | null {
  if (typeof content.id !== "string" || !isObjectId(content.id)) return null;
  return {
    id: content.id,
    slug: typeof content.slug === "string" ? content.slug : null,
    locale: typeof content.locale === "string" ? content.locale : null,
    updatedAt: typeof content.updatedAt === "string" ? content.updatedAt : null,
    data: isRecord(content.data) ? content.data : {},
  };
}

export function fieldsFor(schema: CollectionSchemaInfo | null): {
  titleField: string;
  bodyFields: string[];
} {
  const titleField = schema?.titleField || "title";
  const bodyFields = (schema?.fields ?? [])
    .filter(
      (field) => field.slug !== titleField && TEXT_FIELD_TYPES.has(field.type),
    )
    .map((field) => field.slug);
  return { titleField, bodyFields };
}

export function buildRecord(
  entry: IndexableEntry,
  collection: string,
  url: string | null,
  fields: { titleField: string; bodyFields: string[] },
): AlgoliaRecord {
  const extracted = extractSearchableFields(entry.data, [
    fields.titleField,
    ...fields.bodyFields,
  ]);
  const title =
    truncate(extracted[fields.titleField] ?? "", TITLE_LENGTH) || entry.slug || entry.id;
  const excerpt = truncate(
    fields.bodyFields
      .map((field) => extracted[field] ?? "")
      .filter((value) => value.trim().length > 0)
      .join("\n\n"),
    EXCERPT_LENGTH,
  );
  return {
    objectID: entry.id,
    title,
    slug: entry.slug ?? "",
    url,
    locale: entry.locale,
    updatedAt: entry.updatedAt,
    collection,
    excerpt,
  };
}
