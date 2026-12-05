# emdash-algolia

**Work in progress.** The admin screens and the sync behavior can still change. Use it on a site you can reindex.

Index published EmDash entries in Algolia, and search those indexes from server code. Requires EmDash 1.5 or newer.

This is a native plugin. It runs in the site process because `emdash-algolia/search` has to read the query API key from the database. Install it only if you trust this package. The capability list below gates `ctx` APIs. It is not a sandbox.

## Install

The package is not on npm yet. Install it from GitHub. Node 22.16 or newer is required.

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
      plugins: [emdashAlgolia({ queue: "ALGOLIA_SYNC" })],
    }),
  ],
});
```

`queue` is required. It is the producer binding name in the Worker config. On Cloudflare, export `queue` from `emdash-algolia/worker` on the Worker entry and declare that binding in the Wrangler config.

Set `EMDASH_ENCRYPTION_KEY` before saving the API keys. EmDash encrypts the write and query keys with it. A database backup cannot decrypt them without that key.

Open **Algolia** in the admin. **Configuration** is the first page. Save the Application ID, Write API key, and Query API key. Leaving a key field blank keeps the saved key. Use **Clear write API key** or **Clear query API key** to delete one. For each collection, turn on sync and set the Algolia index name. Collections you leave off are not indexed.

Indexing uses the write key to add and remove records. Search uses the query key on the server. Neither key is returned to the browser. Do not save the Admin API key.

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

Scheduling uses EmDash's own scheduler. The post stays out of Algolia until that scheduler publishes it, which then runs the normal publish hook. On Node or Bun, EmDash checks about once a minute. On Cloudflare, the site needs a Cron Trigger of `* * * * *`. That trigger is also what keeps listing a large sync after you leave the page. Cancelling a schedule leaves an unpublished post out of the index. A published post with a future edit stays indexed as the live version until that edit publishes.

Unpublish and delete remove the record. Restored entries stay out until they are published again. Reindex reads the published rows, so it repairs an index that picked up draft text before this rule.

The record id is the entry id. The content editor sidebar looks that id up and says whether the entry is in its index. The lookup uses the query key, stays on the server, and does not count as a search. Fields are title, slug, public URL, locale, updatedAt, collection, and a short plain-text excerpt. A missing configuration or an Algolia error is logged and does not fail the save.

**Analytics** is its own admin page. It needs an Analytics API key with the analytics permission, saved in Configuration, plus the region from Algolia's Infrastructure page (`us` or `de`). Without that key the page says an Analytics API key is required. With the key, each enabled index shows its record count and its searches for the last 8, 30, or 90 days. The bars are one per day, or those days added up by week or month. Algolia keeps a daily count, so a week or month bar is the sum of its days. Record counts use the query key and are not added to the search total. Collections that share an index name are shown once.

**Sync** walks enabled collections in the background. It upserts published entries by id and does not clear the Algolia index first. Open **Sync**, choose **Start sync**, and leave the page. The page lists each run and the indexes it covers, and it polls every few seconds while a sync is running. A running sync shows an indeterminate progress bar, because the entry list has no total. A finished sync fills the bar. Stopped and failed runs show their counts. The latest 20 runs stay on the page. **Stop sync** cancels the rest. `emdashAlgolia({ queue })` requires `queue`. That value is the producer binding in the Worker config, such as `ALGOLIA_SYNC`, and the Cloudflare queue itself stays in that config. On Cloudflare the plugin reads the binding from the Worker env. A publish, save, unpublish, or delete sends the entry id there, and a full sync only lists published ids onto the same queue. The site Worker exports `queue` from `emdash-algolia/worker`. That consumer reads each row again and writes Algolia, so a large sync is not limited to the time inside one cron run. When the binding is missing, a save writes Algolia directly. A full sync then stays on the cron: on Node or Bun the next batch runs within a couple of seconds, and on Cloudflare it continues on the minute cron, up to 12 seconds at a time. A sync does not remove Algolia records for entries that were deleted while the plugin was off.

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
