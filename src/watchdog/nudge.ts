import type { Task as CoreTask } from "gaffer";
import type { Engine } from "../engine/index.js";
import type { BoardData } from "../flow/index.js";
import { CommentKind, type Task } from "../store/index.js";
import { nudgeComment, nudgeText } from "./text.js";
import { type Sign, StuckKind, type WatchdogDeps } from "./types.js";

export type Stuck = {
	task: Task;
	core: CoreTask<BoardData>;
	sign: Sign;
	silentMs: number;
	afterMs: number;
};

// The one nudge of a stage visit (ADR 0086): a silent builder gets a message, an ended one is handled as its
// failed event, an effect or an idle stage only gets a comment. A task that moved since it was seen is left
// alone. The mark goes in the task's data after the nudge, bound to the visit (the core's enteredAt): a crash
// in between costs one more nudge, never a park without one. `update` does not move the counter, so it
// fences no other call. Returns whether the task was nudged.
export const nudge = async (
	deps: WatchdogDeps,
	engine: Engine,
	stuck: Stuck,
): Promise<boolean> => {
	const { task, core, sign } = stuck;
	const fresh = await engine.core.getTask(core.id);

	if (!fresh || fresh.counter !== core.counter) {
		return false;
	}

	if (sign.kind === StuckKind.Silent && sign.threadId) {
		await deps.threads.send(sign.threadId, nudgeText(stuck.silentMs));
	}

	if (sign.kind === StuckKind.Ended && sign.threadId) {
		await deps.ended(sign.threadId);
	}

	const at = deps.now();

	await engine.core.update(core.id, (latest) => ({
		...latest,
		stuckNudge: { visit: core.enteredAt, at },
	}));
	deps.store.addComment({
		taskId: task.id,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body: nudgeComment(
			sign.kind,
			core.stageName,
			core.effectName,
			stuck.silentMs,
			stuck.afterMs,
		),
	});

	return true;
};
