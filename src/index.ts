import { definePlugin, type PluginDescriptor } from "emdash";

import { handleAdmin } from "./admin.js";
import { ENTRYPOINT, PLUGIN_ID, PLUGIN_VERSION } from "./constants.js";
import { createHooks } from "./indexing.js";

export function emdashAlgolia(): PluginDescriptor {
  return {
    id: PLUGIN_ID,
    version: PLUGIN_VERSION,
    format: "native",
    entrypoint: ENTRYPOINT,
    displayName: "Algolia",
    description: "Sync published entries to Algolia and search them from server code.",
  };
}

export function createPlugin() {
  return definePlugin({
    id: PLUGIN_ID,
    version: PLUGIN_VERSION,
    displayName: "Algolia",
    description: "Sync published entries to Algolia and search them from server code.",
    capabilities: ["content:read", "schema:read", "network:request:unrestricted"],
    allowedHosts: [],
    hooks: createHooks(),
    routes: {
      admin: {
        handler: handleAdmin,
      },
    },
    admin: {
      pages: [{ path: "/settings", label: "Algolia", icon: "magnifying-glass" }],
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
      },
    },
  });
}

export default createPlugin;
