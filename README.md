# emdash-algolia

**Work in progress.** The admin screens and the sync behavior can still change. A dedicated sync page is not built yet. Use it on a site you can reindex.

Index published EmDash entries in Algolia, and search those indexes from server code. Requires EmDash 1.5 or newer.

This is a native plugin. It runs in the site process because `emdash-algolia/search` has to read the admin API key from the database. Install it only if you trust this package. The capability list below gates `ctx` APIs. It is not a sandbox.

## Install

The package is not on npm yet. Install it from GitHub. Node 22.16 or newer is required, and the install builds the package.

```bash
pnpm add github:emilpriver/emdash-algolia
```

```js
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";
import { emdashAlgolia } from "emdash-algolia";

export default defineConfig({
  integrations: [
    emdash({
      plugins: [emdashAlgolia()],
    }),
  ],
});
```

Set `EMDASH_ENCRYPTION_KEY` before saving the API keys. EmDash encrypts the admin and query keys with it. A database backup cannot decrypt them without that key.

Open **Algolia** in the admin. Save the Application ID, Admin API key, and Query API key. Leaving a key field blank keeps the saved key. Use **Clear admin API key** or **Clear query API key** to delete one. For each collection, turn on sync and set the Algolia index name. Collections you leave off are not indexed.

The admin key needs `addObject`, `deleteObject`, and search access. Search uses that key on the server. The query API key is stored encrypted and is not used.

## Search

```ts
import { search } from "emdash-algolia/search";

const results = await search({
  collection: "articles",
  query: "launch",
  page: 0,
  hitsPerPage: 10,
});
```

Call it from Astro server code. `collection` is an EmDash collection slug, not an Algolia index name. Only enabled collections can be searched. `hitsPerPage` is an integer from 1 to 20. The result is hits and counts. It does not include either API key.

Importing this module from the browser throws.

## What gets indexed

Only a published entry is indexed. Publish writes it. A later save writes it again only when that save is the live entry. A draft, a scheduled entry, and any other status are skipped. Saving unpublished edits of an already published article does not change its Algolia record: EmDash keeps the status as published and sends the draft text on the save hook, and this plugin ignores that payload.

Scheduling uses EmDash's own scheduler. The post stays out of Algolia until that scheduler publishes it, which then runs the normal publish hook. On Node or Bun, EmDash checks about once a minute. On Cloudflare, the site needs a Cron Trigger of `* * * * *`. Cancelling a schedule leaves an unpublished post out of the index. A published post with a future edit stays indexed as the live version until that edit publishes.

Unpublish and delete remove the record. Restored entries stay out until they are published again. Reindex reads the published rows, so it repairs an index that picked up draft text before this rule.

The record id is the entry id. Fields are title, slug, public URL, locale, updatedAt, collection, and a short plain-text excerpt. A missing configuration or an Algolia error is logged and does not fail the save.

**Reindex published entries** walks enabled collections one page at a time. Click it again until the toast says the reindex is complete.

## Access

| Capability | Why |
| --- | --- |
| `content:read` | Read published entries and their public URLs |
| `schema:read` | List collections for the index map and text fields |
| `network:request:unrestricted` | Call `https://{applicationId}.algolia.net`. The application id comes from settings, so it cannot be a fixed host. |

`allowedHosts` is empty, which is required for unrestricted network access.

## Development

```bash
pnpm install
pnpm test
pnpm build
```

## License

MIT
