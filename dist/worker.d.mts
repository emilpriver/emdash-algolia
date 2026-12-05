type QueueMessage = {
  body: unknown;
  attempts: number;
  ack: () => void;
  retry: () => void;
};
export declare function queue(batch: {
  messages: ReadonlyArray<QueueMessage>;
}): Promise<void>;
export {};