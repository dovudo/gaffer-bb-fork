import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { interactionText } from "../autonomy/index.js";
import type { Engine } from "../engine/index.js";
import { lifecycleHandlers } from "../lifecycle/index.js";
import type { Store } from "../store/index.js";
import { bbThreadTokens } from "../threads/tokens.js";

// bb's thread events drive the live status and the submit on idle.
export const registerEvents = (
	bb: BbPluginApi,
	store: Store,
	engine: () => Engine | null,
) => {
	const lifecycle = lifecycleHandlers({
		store,
		agents: {
			tokens: bbThreadTokens(bb),
			output: async (threadId) =>
				(await bb.sdk.threads.output({ threadId })).output,
		},
		publish: (channel, payload) => bb.realtime.publish(channel, payload),
		engine,
		warn: (message) => bb.log.warn(message),
	});

	bb.events.on("thread.active", ({ thread }) => lifecycle.active(thread.id));
	bb.events.on("thread.idle", ({ thread }) => lifecycle.idle(thread.id));
	bb.events.on("thread.failed", ({ thread }) => lifecycle.failed(thread.id));
	bb.events.on("interaction.pending", ({ thread, interaction }) =>
		lifecycle.waiting(thread.id, interactionText(interaction)),
	);
	bb.events.on("thread.deleted", ({ thread }) => lifecycle.deleted(thread.id));
};
