import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { interactionText, isWaiting } from "../autonomy/interaction-text.js";
import { bbCatalog } from "./catalog.js";
import { executionOf } from "./execution.js";
import { resolveHostId } from "./host.js";
import { bbThreadTokens } from "./tokens.js";
import type { Threads } from "./types.js";

export const bbThreads = (bb: BbPluginApi): Threads => ({
	spawn: async (input) => {
		const thread = await bb.sdk.threads.spawn({
			projectId: input.projectId,
			environment: {
				type: "host",
				hostId: input.hostId,
				workspace: { type: "unmanaged", path: input.worktreePath },
			},
			...executionOf(input.preset, input.model),
			title: input.title,
			prompt: input.prompt,
			...(input.metadata ? { pluginMetadata: input.metadata } : {}),
			...(input.hidden ? { visibility: "hidden" } : {}),
		});

		return thread.id;
	},
	send: async (threadId, text) => {
		await bb.sdk.threads.send({
			threadId,
			input: [{ type: "text", text, mentions: [] }],
			mode: "steer-if-active",
		});
	},
	stop: async (threadId) => {
		await bb.sdk.threads.stop({ threadId });
	},
	archive: async (threadId) => {
		await bb.sdk.threads.archive({ threadId });
	},
	unarchive: async (threadId) => {
		await bb.sdk.threads.unarchive({ threadId });
	},
	get: async (threadId) => {
		const thread = await bb.sdk.threads.get({ threadId });

		// An archived thread accepts no messages (HTTP 409), so for Gaffer it is gone like a deleted one:
		// a rework or a restart then starts a new thread instead of failing on the old one.
		return {
			status: thread.status,
			deleted: thread.deletedAt != null || thread.archivedAt != null,
		};
	},
	output: async (threadId) =>
		(await bb.sdk.threads.output({ threadId })).output,
	pending: async (threadId) => {
		const list: readonly { status?: string }[] =
			await bb.sdk.threads.interactions.list({ threadId });

		return list.filter(
			(entry) => entry.status === undefined || entry.status === "pending",
		).length;
	},
	catalog: bbCatalog(bb),
	tokens: bbThreadTokens(bb),
	lastEventAt: async (threadId) => {
		const events = await bb.sdk.threads.events.list({
			threadId,
			order: "desc",
			limit: "1",
		});

		return events[0]?.createdAt ?? null;
	},
	waiting: async (threadId) => {
		const list: readonly unknown[] = await bb.sdk.threads.interactions.list({
			threadId,
		});
		const first = list.find(isWaiting);

		return first === undefined ? null : { text: interactionText(first) };
	},
	resolveHostId: (machineId) => resolveHostId(bb, machineId),
});
