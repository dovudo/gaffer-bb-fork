import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { REFERENCE_PRESET, type Store, type Task } from "../store/index.js";
import { fail } from "./errors.js";

// The owner's own decisions (answer, decide, steer) are refused from the task's own agent threads; the reference
// thread of a task is the owner's (ADR 0057, 0094).
export const refuseOwnAgent = (
	store: Store,
	ctx: PluginCliContext,
	task: Task,
	what: string,
) => {
	const link = ctx.threadId ? store.getThread(ctx.threadId) : undefined;

	if (link?.taskId === task.id && link.presetName !== REFERENCE_PRESET) {
		fail(
			`${what} of ${task.key} are the owner's, not an agent's of the task`,
			"owner_only",
			"write what you need in a comment or under `Needs owner` in PROGRESS.md",
		);
	}
};
