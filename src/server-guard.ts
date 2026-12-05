export function assertServer(): void {
  const env = (import.meta as ImportMeta & { env?: { SSR?: boolean } }).env;
  if (env?.SSR === false || typeof globalThis.window !== "undefined") {
    throw new Error("emdash-algolia/search can only run on the server");
  }
}
