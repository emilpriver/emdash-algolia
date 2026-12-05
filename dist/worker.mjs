import { withEmDashRuntime } from "emdash/middleware";
import "./constants-D4oL4LCn.mjs";
// src/worker.ts
async function queue(batch) {
	await withEmDashRuntime(async (runtime) => {
		for (const message of batch.messages) {
			const finalAttempt = message.attempts >= 5;
			try {
				if ((await runtime.handlePluginApiRoute("emdash-algolia", "POST", "/reconcile", new Request("https://internal/reconcile", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						...finalAttempt ? { "x-emdash-algolia-final": "1" } : {}
					},
					body: JSON.stringify(message.body)
				}))).success) message.ack();
				else if (finalAttempt) message.ack();
				else message.retry();
			} catch {
				if (finalAttempt) message.ack();
				else message.retry();
			}
		}
	});
}
export { queue };
