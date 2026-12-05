import { definePlugin, type PluginDescriptor } from "emdash";

import { handleAdmin } from "./admin.js";
import { handleAnalytics } from "./analytics.js";
import {
  ADMIN_ENTRY,
  ANALYTICS_PAGE,
  ENTRYPOINT,
  PLUGIN_ID,
  PLUGIN_VERSION,
  SYNC_PAGE,
  SYNC_TIMEOUT_MS,
} from "./constants.js";
import { createHooks } from "./indexing.js";
import { handlePresence } from "./presence.js";
import { configureQueue, requireQueueName, type AlgoliaPluginOptions } from "./queue.js";
import { handleReconcile } from "./reconcile.js";
import { continueSync, handleSyncStart, handleSyncStatus, handleSyncStop } from "./sync-job.js";

export type { AlgoliaPluginOptions } from "./queue.js";

export function emdashAlgolia(options: AlgoliaPluginOptions): PluginDescriptor<AlgoliaPluginOptions> {
  const queue = requireQueueName(options);
  return {
    id: PLUGIN_ID,
    version: PLUGIN_VERSION,
    format: "native",
    entrypoint: ENTRYPOINT,
    adminEntry: ADMIN_ENTRY,
    displayName: "Algolia",
    description: "Sync published entries to Algolia and search them from server code.",
    options: { queue },
  };
}

export function createPlugin(options: AlgoliaPluginOptions) {
  configureQueue(requireQueueName(options));
  return definePlugin({
    id: PLUGIN_ID,
    version: PLUGIN_VERSION,
    displayName: "Algolia",
    description: "Sync published entries to Algolia and search them from server code.",
    capabilities: ["content:read", "schema:read", "network:request:unrestricted"],
    allowedHosts: [],
    hooks: {
      ...createHooks(),
      cron: {
        timeout: SYNC_TIMEOUT_MS,
        handler: async (event, ctx) => {
          await continueSync(event.name, ctx);
        },
      },
    },
    routes: {
      admin: {
        handler: handleAdmin,
      },
      "sync-status": {
        handler: handleSyncStatus,
      },
      "sync-start": {
        handler: handleSyncStart,
      },
      "sync-stop": {
        handler: handleSyncStop,
      },
      analytics: {
        handler: handleAnalytics,
      },
      presence: {
        permission: "content:read",
        handler: handlePresence,
      },
      reconcile: {
        permission: "plugins:manage",
        handler: handleReconcile,
      },
    },
    admin: {
      entry: ADMIN_ENTRY,
      pages: [
        { path: "/settings", label: "Settings", icon: "magnifying-glass", group: "Algolia" },
        { path: SYNC_PAGE, label: "Sync", icon: "arrows-clockwise", group: "Algolia" },
        { path: ANALYTICS_PAGE, label: "Analytics", icon: "chart-bar", group: "Algolia" },
      ],
      settingsSchema: {
        appId: {
          type: "string",
          label: "Application ID",
          description: "Algolia Application ID. Letters and numbers only.",
        },
        writeApiKey: {
          type: "secret",
          label: "Write API key",
          description: "Used on the server to add and remove records. Never sent to the browser.",
        },
        queryApiKey: {
          type: "secret",
          label: "Query API key",
          description: "Used on the server to search. Never sent to the browser.",
        },
        analyticsApiKey: {
          type: "secret",
          label: "Analytics API key",
          description: "Used on the server to read search stats. Needs the analytics permission. Never sent to the browser.",
        },
        analyticsRegion: {
          type: "string",
          label: "Analytics region",
          description: "us or de. This is the region shown under Infrastructure, Analytics in the Algolia dashboard.",
        },
      },
    },
  });
}

export default createPlugin;
