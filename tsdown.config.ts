import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/search.ts", "src/search-browser.ts", "src/admin.tsx", "src/worker.ts", "src/queue-env.ts"],
  format: "esm",
  dts: true,
  clean: true,
  deps: {
    alwaysBundle: ["@emdash-cms/blocks"],
    onlyBundle: ["@emdash-cms/blocks"],
    neverBundle: ["react", "react/jsx-runtime", "react/jsx-dev-runtime", "emdash", "emdash/middleware", "emdash/plugin-utils", "cloudflare:workers"],
  },
});
