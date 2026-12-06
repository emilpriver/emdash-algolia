# emdash-algolia

Index published EmDash entries in Algolia via Cloudflare Queues and search them from server code.

Requires EmDash 1.5+ and Node 22.16+. Native plugin (runs in the site process, not sandboxed). Admin screens and sync behavior can still change; use on a site you can reindex.

## Setup (~5 minutes)

1. Install from GitHub:

   ```bash
   pnpm add github:emilpriver/emdash-algolia
   ```

2. Register the plugin in `astro.config.mjs` with your queue binding name (`queue` is required):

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

3. Create a Cloudflare Queue and bind it in `wrangler.jsonc`:

   ```bash
   npx wrangler queues create my-algolia-sync
   ```

   ```jsonc
   {
     "queues": {
       "producers": [
         { "binding": "ALGOLIA_SYNC", "queue": "my-algolia-sync" }
       ],
       "consumers": [
         {
           "queue": "my-algolia-sync",
           "max_batch_size": 1,
           "max_batch_timeout": 1,
           "max_retries": 5
         }
       ]
     }
   }
   ```

4. Export `queue` from `emdash-algolia/worker` in `src/worker.ts`:

   ```ts
   import handler, { PluginBridge } from "@emdash-cms/cloudflare/worker";
   import { queue } from "emdash-algolia/worker";

   export { PluginBridge };
   export default { ...handler, queue } satisfies ExportedHandler;
   ```

5. Set `EMDASH_ENCRYPTION_KEY`, deploy, then open **Algolia → Configuration** in EmDash admin:
   - Save your **Application ID**, **Write API key**, and **Query API key** (never save the Admin API key).
   - Turn on sync and set an Algolia index name for each collection to index.

**Done when:** publishing an entry shows it as indexed in the content editor sidebar.

## Queues

Indexing runs on Cloudflare Queues. Normal publishing, updates, deletes, and syncs need no Cron Trigger.

- **Single changes:** Publish, live save, unpublish, and delete push the entry ID to your `queue` binding.
- **Consumer:** `emdash-algolia/worker` re-reads the entry, writes or deletes the Algolia record, and retries failures up to 5 times.
- **Full sync:** **Algolia → Sync** enqueues published entry IDs onto the same queue; the worker indexes them asynchronously.
- **Local fallback:** When the queue binding is absent (local Node or Bun dev), saves write directly to Algolia.
- **Optional cron (`* * * * *`):** Only needed if you use EmDash scheduled publishing or have a very large catalog that cannot finish listing IDs within 3 seconds.

## Search (server only)

```ts
import { search } from "emdash-algolia/search";

const results = await search({
  collection: "articles", // EmDash collection slug, not Algolia index name
  query: "launch",
  page: 0,
  hitsPerPage: 10, // integer 1–20
});
```

- Run from Astro server code only; calling `search()` in the browser throws.
- Only enabled collections are searchable.
- Write and query API keys stay encrypted on the server and are never returned to the browser.

## What gets indexed

```json
{
  "objectID": "01JXYZ8A9B2C3D4E5F6G7H8J9K",
  "title": "Launch",
  "slug": "launch",
  "url": "https://example.com/blog/launch",
  "locale": "en",
  "updatedAt": "2026-01-02T00:00:00.000Z",
  "collection": "posts",
  "excerpt": "Short plain-text excerpt from the entry body.",
  "cover_url": "https://example.com/_emdash/api/media/file/0W8HY65PPMW6MW3PXM9DWQZGYT.png"
}
```

- **Published only:** Publish indexes the entry; live saves update it. Drafts, scheduled posts, and unpublished edits to live entries are skipped.
- **Removals:** Unpublish and delete remove the record. Restored entries stay out until published again.
- **Optional `cover_url`:** Resolved from the collection's cover/image field (e.g. `featured_image`) and omitted when the entry has no cover image.
- **Safe failures:** Missing config or Algolia errors are logged and do not block saving.

## Admin pages

1. **Configuration** (first page): Save or clear Application ID, Write/Query/Analytics keys, analytics region (`us` or `de`), and collection index mappings. Blank key fields keep the saved key.
2. **Sync**: Start or stop a full reindex of published entries and inspect the latest 20 runs. Upserts by ID without clearing the index or deleting orphaned records.
3. **Analytics**: Record counts and search volume for the last **1 to 7 days** by day, week, or month. Needs an Analytics API key (`analytics` permission) and region (`us` or `de`).
4. **Editor sidebar**: Shows whether the current entry exists in Algolia (server-side lookup, excluded from search analytics).

## Access

| Capability | Why |
| --- | --- |
| `content:read` | Read published entries and public URLs |
| `schema:read` | Read collections and text fields |
| `network:request:unrestricted` | Call `https://{applicationId}.algolia.net` (host comes from settings) |

`allowedHosts` is `[]` (required for unrestricted network access).

## Development

```bash
pnpm install
pnpm test
pnpm build
```

## License

MIT
