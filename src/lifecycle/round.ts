import { callUnlocked, coreTaskOf } from "../engine/index.js";
import { CommentKind, REFERENCE_PRESET } from "../store/index.js";
import { recordTokens, roundLimitOf } from "../usage/index.js";
import { completionOf, freshBuildIn } from "../versions/index.js";
import type { Lifecycle } from "./types.js";

// The builder of a fresh round has used more than the round's slice of the budget (ADR 0052). The round is marked
// cut, so the evaluator is told, and a comment says so. `stop` is for a thread that is still running (the sweep):
// it is stopped and the stage is completed as if the turn had ended, so the evaluator still judges what was
// achieved. At an idle event the turn is over already and the caller completes the stage itself.
// Only a stage whose build is `fresh` has a round; elsewhere nothing happens. Returns whether the round was cut.
export const cutLongRound = async (
	lifecycle: Lifecycle,
	threadId: string,
	stop: boolean,
): Promise<boolean> => {
	const { agents } = lifecycle;

	if (agents) {
		await recordTokens({ agents, store: lifecycle.store }, threadId);
	}

	const engine = lifecycle.engine();
	const link = lifecycle.store.getThread(threadId);
	const task = link && engine?.store.getTaskById(link.taskId);

	if (!engine || !link || !task || link.presetName === REFERENCE_PRESET) {
		return false;
	}

	return engine.versions.serialize(task.projectId, async () => {
		const core = await coreTaskOf(engine, link.taskId);

		if (!core || core.effectName || core.data.threadId !== threadId) {
			return false;
		}

		const pinned = engine.versions.pinned.ofTask(core);

		if (!pinned.ok || !freshBuildIn(pinned.spec, core.stageName)) {
			return false;
		}

		if (!engine.store.settingsConfigured(task.projectId)) {
			return false;
		}

		const settings = engine.store.getSettings(task.projectId);
		const used = lifecycle.store.getThread(threadId)?.tokens ?? 0;
		const limit = roundLimitOf(
			core.data.tokenLimit,
			settings.tokenBudget,
			settings.roundTokenLimit,
		);

		if (used <= limit || core.data.evalCut) {
			return false;
		}

		await engine.core.update(core.id, (latest) => ({
			...latest,
			evalCut: true,
		}));
		lifecycle.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `The builder's round used ${used} tokens, over the round limit of ${limit}. The round is stopped and the evaluator judges what was achieved.`,
		});

		const completion = completionOf(pinned.spec, core.stageName);

		if (stop && completion) {
			await agents?.stop?.(threadId).catch(() => {});
			await callUnlocked(engine, link.taskId, completion, core.counter);
		}

		return true;
	});
};
