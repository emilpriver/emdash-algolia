export const INDEX_QUEUE_KEY = "EMDASH_ALGOLIA_QUEUE";

export interface IndexMessage {
  collection: string;
  ids: string[];
  runId: string | null;
  chunkId: string;
}

export interface IndexQueue {
  sendBatch(messages: Array<{ body: IndexMessage }>): Promise<void>;
}

export function readIndexQueue(): IndexQueue | null {
  const value = (globalThis as Record<string, unknown>)[INDEX_QUEUE_KEY];
  if (!value || typeof value !== "object") return null;
  const sendBatch = (value as { sendBatch?: unknown }).sendBatch;
  if (typeof sendBatch !== "function") return null;
  return value as IndexQueue;
}

export async function sendIndexMessage(message: IndexMessage): Promise<"sent" | "absent"> {
  const queue = readIndexQueue();
  if (!queue) return "absent";
  await queue.sendBatch([{ body: message }]);
  return "sent";
}
