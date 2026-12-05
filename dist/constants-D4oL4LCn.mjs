// src/constants.ts
const PLUGIN_ID = "emdash-algolia";
const PLUGIN_VERSION = "0.1.0";
const ENTRYPOINT = "emdash-algolia";
const SETTINGS_PAGE = "/settings";
const SYNC_PAGE = "/sync";
const ANALYTICS_PAGE = "/analytics";
const SYNC_STATE_KEY = "state:sync";
const SYNC_HISTORY_KEY = "state:sync:history";
const SYNC_LOCK_KEY = "state:sync:lock";
const SYNC_TASK = "sync";
const SYNC_CONTINUE_A = "sync-a";
const SYNC_CONTINUE_B = "sync-b";
const SYNC_BUDGET_MS = 12e3;
const SYNC_START_BUDGET_MS = 3e3;
const SYNC_LOCK_MS = 2e4;
const ADMIN_ENTRY = "emdash-algolia/admin";
const SYNC_TIMEOUT_MS = 15e3;
const TEXT_FIELD_TYPES = /* @__PURE__ */ new Set([
	"string",
	"text",
	"portableText"
]);
export { SYNC_TIMEOUT_MS as _, PLUGIN_VERSION as a, SYNC_CONTINUE_A as c, SYNC_LOCK_KEY as d, SYNC_LOCK_MS as f, SYNC_TASK as g, SYNC_STATE_KEY as h, PLUGIN_ID as i, SYNC_CONTINUE_B as l, SYNC_START_BUDGET_MS as m, ANALYTICS_PAGE as n, SETTINGS_PAGE as o, SYNC_PAGE as p, ENTRYPOINT as r, SYNC_BUDGET_MS as s, ADMIN_ENTRY as t, SYNC_HISTORY_KEY as u, TEXT_FIELD_TYPES as v };
