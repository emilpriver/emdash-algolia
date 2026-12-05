import type {
  CollectionSchemaInfo,
  ContentItem,
  PluginContext,
  RouteContext,
} from "emdash";

export const ADMIN_KEY = "admin-key-test-value";
export const QUERY_KEY = "query-key-test-value";
export const APP_ID = "ALGOLIAAPP1";
export const ENTRY_ID = "01HCONTENTID00000000000000";

export function memoryStore(initial: Record<string, unknown> = {}) {
  const values = new Map(Object.entries(initial));
  const sets: string[] = [];
  const reads: string[] = [];
  return {
    sets,
    reads,
    values,
    async get<T>(key: string): Promise<T | null> {
      reads.push(key);
      return values.has(key) ? (values.get(key) as T) : null;
    },
    async set(key: string, value: unknown) {
      sets.push(key);
      values.set(key, value);
    },
    async delete(key: string) {
      values.delete(key);
      return true;
    },
  };
}

export function field(slug: string, type: CollectionSchemaInfo["fields"][number]["type"]) {
  return {
    slug,
    label: slug,
    type,
    required: false,
    unique: false,
    searchable: true,
    indexed: false,
    translatable: true,
    sortOrder: 0,
  };
}

export function collection(slug: string, label = slug): CollectionSchemaInfo {
  return {
    slug,
    label,
    labelSingular: null,
    description: null,
    supports: [],
    hasSeo: false,
    titleField: "title",
    dateField: null,
    urlPattern: `/${slug}/{slug}`,
    routable: true,
    hidden: false,
    fields: [field("title", "string"), field("body", "portableText"), field("hero", "image")],
  };
}

export function entry(overrides: Partial<ContentItem> = {}): ContentItem {
  return {
    id: ENTRY_ID,
    type: "articles",
    slug: "launch",
    status: "published",
    locale: "en",
    data: {
      title: "Launch",
      body: [{ _type: "block", children: [{ _type: "span", text: "Hello world" }] }],
      hero: { src: "https://cdn.example/hero.jpg" },
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    publishedAt: "2026-01-02T00:00:00.000Z",
    authorId: null,
    ...overrides,
  } as ContentItem;
}

export function configuredIndexes() {
  return [{ collection: "articles", indexName: "articles_prod", enabled: true }];
}

export interface Harness {
  ctx: PluginContext;
  calls: Array<{ url: string; init?: RequestInit }>;
  warnings: string[];
  store: ReturnType<typeof memoryStore>;
}

export function harness(options?: {
  settings?: Record<string, unknown>;
  fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>;
}): Harness {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const warnings: string[] = [];
  const store = memoryStore(
    options?.settings ?? {
      appId: APP_ID,
      adminApiKey: ADMIN_KEY,
      queryApiKey: QUERY_KEY,
      indexes: configuredIndexes(),
    },
  );
  const kv = memoryStore();
  const articles = collection("articles", "Articles");
  const ctx = {
    settings: store,
    kv,
    http: {
      fetch: async (url: string, init?: RequestInit) => {
        calls.push({ url, init });
        if (options?.fetchImpl) return options.fetchImpl(url, init);
        return new Response("{}", { status: 200 });
      },
    },
    log: {
      debug() {},
      info() {},
      warn(message: string) {
        warnings.push(message);
      },
      error() {},
    },
    content: {
      async get() {
        return null;
      },
      async list() {
        return { items: [entry()], cursor: undefined, hasMore: false };
      },
      async getPublicUrl() {
        return "https://example.com/articles/launch";
      },
    },
    schema: {
      async listCollections() {
        return [articles, collection("pages", "Pages")];
      },
      async getCollection(slug: string) {
        return slug === "articles" ? articles : collection(slug, slug);
      },
    },
  } as unknown as PluginContext;
  return { ctx, calls, warnings, store };
}

export function route(ctx: PluginContext, input: unknown): RouteContext {
  return { ...ctx, input } as RouteContext;
}
