export interface AlgoliaPluginOptions {
  queue: string;
}

export interface IndexMessage {
  collection: string;
  ids: string[];
  runId: string | null;
  chunkId: string;
}

export interface IndexQueue {
  sendBatch(messages: Array<{ body: IndexMessage }>): Promise<void>;
}

let bindingName: string | null = null;

export function requireQueueName(options: { queue?: unknown } | undefined): string {
  const queue = options?.queue;
  if (typeof queue !== "string" || queue.trim() === "") {
    throw new Error("emdashAlgolia requires a queue name");
  }
  return queue.trim();
}

export function configureQueue(name: string): void {
  bindingName = name;
}

async function loadEnv(): Promise<Record<string, unknown> | null> {
  try {
    const { env } = await import("./queue-env.js");
    if (!env || typeof env !== "object") return null;
    return env;
  } catch {
    return null;
  }
}

export async function readIndexQueue(): Promise<IndexQueue | null> {
  if (!bindingName) return null;
  const env = await loadEnv();
  if (!env) return null;
  const value = env[bindingName];
  if (!value || typeof value !== "object") return null;
  const sendBatch = (value as { sendBatch?: unknown }).sendBatch;
  if (typeof sendBatch !== "function") return null;
  return value as IndexQueue;
}

export async function sendIndexMessage(message: IndexMessage): Promise<"sent" | "absent"> {
  const queue = await readIndexQueue();
  if (!queue) return "absent";
  await queue.sendBatch([{ body: message }]);
  return "sent";
}
