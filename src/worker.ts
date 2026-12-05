import { withEmDashRuntime } from "emdash/middleware";

import { PLUGIN_ID } from "./constants.js";

type QueueMessage = {
  body: unknown;
  attempts: number;
  ack: () => void;
  retry: () => void;
};

export async function queue(batch: { messages: ReadonlyArray<QueueMessage> }): Promise<void> {
  await withEmDashRuntime(async (runtime) => {
    for (const message of batch.messages) {
      const finalAttempt = message.attempts >= 5;
      try {
        const result = await runtime.handlePluginApiRoute(
          PLUGIN_ID,
          "POST",
          "/reconcile",
          new Request("https://internal/reconcile", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...(finalAttempt ? { "x-emdash-algolia-final": "1" } : {}),
            },
            body: JSON.stringify(message.body),
          }),
        );
        if (result.success) message.ack();
        else if (finalAttempt) message.ack();
        else message.retry();
      } catch {
        if (finalAttempt) message.ack();
        else message.retry();
      }
    }
  });
}
