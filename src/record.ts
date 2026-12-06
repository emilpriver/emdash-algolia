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
  cover_url?: string;
}

const COVER_FIELD_PRIORITY = [
  "featured_image",
  "cover_image",
  "cover",
  "cover_url",
  "featuredImage",
  "coverImage",
  "image",
];

const INTERNAL_MEDIA_PREFIX = "/_emdash/api/media/file/";
const ABSOLUTE_URL_RE = /^https?:\/\//i;
const TRAILING_SLASHES_RE = /\/+$/;

function baseOriginOf(siteUrl?: string | null, publicUrl?: string | null): string | null {
  const site = typeof siteUrl === "string" ? siteUrl.trim().replace(TRAILING_SLASHES_RE, "") : "";
  if (site && ABSOLUTE_URL_RE.test(site)) return site;
  if (typeof publicUrl === "string" && ABSOLUTE_URL_RE.test(publicUrl)) {
    try {
      return new URL(publicUrl).origin;
    } catch {
      return null;
    }
  }
  return null;
}

function resolveImageHref(raw: string, origin: string | null): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (ABSOLUTE_URL_RE.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return origin ? `${origin}${trimmed}` : trimmed;
  }
  return null;
}

function mediaFilePath(rawKey: string): string | null {
  const key = rawKey.trim();
  if (!key) return null;
  const segments = key.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    return `${INTERNAL_MEDIA_PREFIX}${encodeURIComponent(key)}`;
  }
  return `${INTERNAL_MEDIA_PREFIX}${segments.map(encodeURIComponent).join("/")}`;
}

function imageUrlFromValue(value: unknown, origin: string | null): string | null {
  if (typeof value === "string") return resolveImageHref(value, origin);
  if (!isRecord(value)) return null;
  if (typeof value.src === "string") {
    const resolved = resolveImageHref(value.src, origin);
    if (resolved) return resolved;
  }
  if (typeof value.url === "string") {
    const resolved = resolveImageHref(value.url, origin);
    if (resolved) return resolved;
  }
  const storageKey =
    (isRecord(value.meta) && typeof value.meta.storageKey === "string" ? value.meta.storageKey : null) ??
    (typeof value.storageKey === "string" ? value.storageKey : null);
  if (storageKey) {
    const path = mediaFilePath(storageKey);
    if (path) return resolveImageHref(path, origin);
  }
  if (typeof value.id === "string" && value.id.trim()) {
    const id = value.id.trim();
    if (typeof value.filename === "string" && value.filename.trim()) {
      const path = `/_emdash/api/media/asset/${encodeURIComponent(id)}/${encodeURIComponent(value.filename.trim())}`;
      return resolveImageHref(path, origin);
    }
    const path = mediaFilePath(id);
    if (path) return resolveImageHref(path, origin);
  }
  return null;
}

function coverUrlOf(
  data: Record<string, unknown>,
  coverFields: string[],
  origin: string | null,
): string | null {
  for (const field of coverFields) {
    const resolved = imageUrlFromValue(data[field], origin);
    if (resolved) return resolved;
  }
  return null;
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
  coverFields: string[];
} {
  const titleField = schema?.titleField || "title";
  const schemaFields = schema?.fields ?? [];
  const bodyFields = schemaFields
    .filter(
      (field) => field.slug !== titleField && TEXT_FIELD_TYPES.has(field.type),
    )
    .map((field) => field.slug);
  if (!schema) {
    return { titleField, bodyFields, coverFields: [...COVER_FIELD_PRIORITY] };
  }
  const imageSlugs = schemaFields
    .filter((field) => field.type === "image")
    .map((field) => field.slug);
  const coverFields: string[] = [];
  for (const preferred of COVER_FIELD_PRIORITY) {
    if (imageSlugs.includes(preferred)) coverFields.push(preferred);
  }
  if (
    !coverFields.includes("cover_url") &&
    schemaFields.some(
      (field) =>
        field.slug === "cover_url" &&
        (field.type === "url" || field.type === "string"),
    )
  ) {
    coverFields.push("cover_url");
  }
  for (const slug of imageSlugs) {
    if (!coverFields.includes(slug)) coverFields.push(slug);
  }
  return { titleField, bodyFields, coverFields };
}

export function buildRecord(
  entry: IndexableEntry,
  collection: string,
  url: string | null,
  fields: { titleField: string; bodyFields: string[]; coverFields?: string[] },
  siteUrl?: string | null,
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
  const coverUrl = coverUrlOf(
    entry.data,
    fields.coverFields ?? COVER_FIELD_PRIORITY,
    baseOriginOf(siteUrl, url),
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
    ...(coverUrl ? { cover_url: coverUrl } : {}),
  };
}
