export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isAppId(value: string): boolean {
  return /^[A-Za-z0-9]{2,32}$/.test(value);
}

export function isIndexName(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,255}$/.test(value);
}

export function isCollectionSlug(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(value);
}

export function isObjectId(value: string): boolean {
  return /^[A-Za-z0-9._:-]{1,200}$/.test(value);
}

export function syncActionId(slug: string): string {
  return `sync_${slug}`;
}

export function indexActionId(slug: string): string {
  return `index_${slug}`;
}

export function truncate(value: string, length: number): string {
  const compact = value.replace(/\s+/g, " ").trim();
  if (compact.length <= length) return compact;
  return `${compact.slice(0, length - 1)}…`;
}

export function redact(text: string, secret: string): string {
  if (!secret) return text;
  return text.split(secret).join("[redacted]");
}
