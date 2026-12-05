import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/search.ts", "src/search-browser.ts"],
  format: "esm",
  dts: true,
  clean: true,
  deps: {
    alwaysBundle: ["@emdash-cms/blocks"],
    onlyBundle: ["@emdash-cms/blocks"],
  },
});
