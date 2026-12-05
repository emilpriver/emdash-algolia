export function assertServer(): void {
  if (typeof document !== "undefined") {
    throw new Error("emdash-algolia/search can only run on the server");
  }
}
