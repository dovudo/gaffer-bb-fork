import { StageName } from "../flow/index.js";
import { taskTokens } from "../usage/index.js";
import { InternalEffect } from "../versions/index.js";
import { CHANGED_CHANNEL } from "./call.js";
import { ensureCoreTask } from "./create.js";
import type { Engine } from "./types.js";

export type BudgetResumed = { ok: true } | { ok: false; reason: string };

// The person's "continue with a new limit" (ADR 0043). Under the project key, for a task the budget stopped
// (needs_human with data.budgetStage): the new limit must be a whole number above what the task has used,
// else the next agent turn would stop it again at once. It is written to data.tokenLimit, then the internal
// `budgetResume` effect sends the task back to its stage, fenced on the counter it was decided from.
export const resumeWithLimit = async (
	engine: Engine,
	taskId: string,
	limit: number,
): Promise<BudgetResumed> => {
	const task = engine.store.getTaskById(taskId);

	if (!task) {
		throw new Error(`Task not found: ${taskId}`);
	}

	return engine.versions.serialize(task.projectId, async () => {
		const coreTaskId = await ensureCoreTask(engine, taskId);
		const core = await engine.core.getTask(coreTaskId);

		if (!core) {
			return { ok: false, reason: "Gaffer: task is not in the engine" };
		}

		if (
			core.stageName !== StageName.NeedsHuman ||
			!core.data.budgetStage ||
			core.effectName !== null
		) {
			return {
				ok: false,
				reason: "Gaffer: the task was not stopped by its token budget",
			};
		}

		const used = taskTokens(engine.store, taskId);

		if (!Number.isInteger(limit) || limit <= used) {
			return {
				ok: false,
				reason: `Gaffer: the new limit must be a whole number above the ${used} tokens already used`,
			};
		}

		await engine.core.update(coreTaskId, (latest) => ({
			...latest,
			tokenLimit: limit,
		}));

		const answer = await engine.core.call(
			coreTaskId,
			InternalEffect.BudgetResume,
			{ expectedCounter: core.counter },
		);

		if (!answer.ok) {
			return {
				ok: false,
				reason: `Gaffer: ${InternalEffect.BudgetResume} rejected (${answer.reason})`,
			};
		}

		engine.publish(CHANGED_CHANNEL, {});

		return { ok: true };
	});
};
