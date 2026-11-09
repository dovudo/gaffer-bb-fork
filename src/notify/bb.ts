import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { NotifyMode, type Send } from "./types.js";

const SEND_TIMEOUT_MS = 15_000;

// The plugin settings entry (Settings → Installed plugins → Gaffer, or bb plugin config gaffer-bb set notify …).
export const NOTIFY_SETTINGS = {
	notify: {
		type: "select",
		label: "Gaffer: push notifications",
		description:
			"attention: a task entered a stage that needs you (review, needs a decision, PR, plan); all: also on completion; off: no notifications.",
		options: Object.values(NotifyMode),
		default: NotifyMode.Attention,
	},
} as const;

export const modeOf = (value: string): NotifyMode =>
	Object.values(NotifyMode).find((mode) => mode === value) ??
	NotifyMode.Attention;

const sent = z.object({
	ok: z.literal(true),
	channels: z.array(z.enum(["web", "desktop", "mobile"])),
});

// bb's push-notifications plugin: `notifications.send` (its SKILL.md). An empty channel list means nothing
// was delivered, which counts as a failure; a call that hangs is cut off.
export const bbSend =
	(plugins: Pick<BbPluginApi["sdk"]["plugins"], "callRpc">): Send =>
	async ({ title, body }) => {
		const result = await plugins.callRpc({
			pluginId: "push-notifications",
			method: "notifications.send",
			input: { title, body },
			outputSchema: sent,
			signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
		});

		if (result.channels.length === 0) {
			throw new Error("no notification channel received it");
		}
	};
