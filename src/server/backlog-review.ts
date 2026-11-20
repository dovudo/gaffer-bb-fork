import type { BbPluginApi, PluginSettingsHandle } from "@get-bb/plugin-sdk";
import {
	type BACKLOG_REVIEW_SETTINGS,
	createBacklogReview,
	REVIEW_TOOL,
	reviewModeOf,
	reviewReport,
	submitReport,
} from "../backlog-review/index.js";
import { cancelBacklogTask, gatherBacklog } from "../board/index.js";
import type { BoardPorts } from "../board/types.js";
import { runsHermesFlow } from "../hermes/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

const text = (body: string, isError = false) => ({
	content: [{ type: "text" as const, text: body }],
	isError,
});

// The backlog review (ADR 0079): its tool, granted by `configure` (agent-config.ts) only to a review thread, and
// the service the engine's pass ticks. The board's ports are read when used.
export const backlogReviewWiring = (
	bb: BbPluginApi,
	store: Store,
	threads: Threads,
	board: () => BoardPorts,
	settings: Pick<PluginSettingsHandle<typeof BACKLOG_REVIEW_SETTINGS>, "get">,
	warn: (message: string) => void,
) => {
	bb.agents.registerTool({
		name: REVIEW_TOOL,
		description:
			"Hand over the backlog review: one verdict per task you were given (keep, stale, duplicate, done-elsewhere, unclear) with a plain Russian why and technical evidence. It is checked at once; if it is refused, the answer lists what to fix.",
		instructions: `Use ${REVIEW_TOOL} exactly once to hand over the review; chat text is not read.`,
		parameters: reviewReport,
		execute: async (params, context) => {
			const handed = submitReport(store, context.threadId, params, Date.now());

			if (handed.ok) {
				board().changed();
			}

			return text(handed.text, !handed.ok);
		},
	});

	return createBacklogReview({
		store,
		threads,
		kv: bb.storage.kv,
		reviewable: (projectId) =>
			store.getProject(projectId)?.archivedAt === null &&
			!runsHermesFlow(store, projectId),
		gather: (projectId, taskIds) => gatherBacklog(board(), projectId, taskIds),
		mode: async () => reviewModeOf((await settings.get()).backlogReview),
		cancel: (taskId, comment) => cancelBacklogTask(board(), taskId, comment),
		now: Date.now,
		warn,
		changed: () => board().changed(),
	});
};
