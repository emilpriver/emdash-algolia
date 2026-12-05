import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/search.ts", "src/search-browser.ts", "src/admin.tsx"],
  format: "esm",
  dts: true,
  clean: true,
  deps: {
    alwaysBundle: ["@emdash-cms/blocks"],
    onlyBundle: ["@emdash-cms/blocks"],
    neverBundle: ["react", "react/jsx-runtime", "react/jsx-dev-runtime", "emdash", "emdash/plugin-utils"],
  },
});
