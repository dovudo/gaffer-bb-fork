import { CHANGED_CHANNEL, coreTaskOf } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import { REFERENCE_PRESET } from "../store/index.js";
import {
	limitOf,
	overBudget,
	recordTokens,
	taskTokens,
} from "../usage/index.js";
import { InternalEffect } from "../versions/index.js";
import { warnNear } from "./near.js";
import type { Lifecycle } from "./types.js";

// The stages where an agent of the task is at work, so a stop over the budget makes sense: the code flow,
// the flow without git (preparing, working) and the planner. Anywhere else (a person has the task, a pull
// request is open, a plan waits for review, it is done or not started) a late idle event of an earlier thread
// must not stop the task. An allow list, so a stage added later is never stopped by accident.
export const RUNNING: string[] = [
	StageName.Claiming,
	StageName.Building,
	StageName.Verifying,
	"ai_review",
	"evaluating",
	"preparing",
	"working",
	"planning",
];

// After an agent turn: keeps the thread's token total (idempotent), then, if the task is over its budget,
// has the engine's `overBudget` effect stop and park it. Returns true when the task was stopped, so the
// idle event must not complete the stage. Nothing happens when no limit is set, when an effect is running
// (the AI review checks for itself), or when the task is already with a person: one stop per excess.
export const afterAgentTurn = async (
	lifecycle: Lifecycle,
	threadId: string,
): Promise<boolean> => {
	const { agents } = lifecycle;

	if (agents) {
		await recordTokens({ agents, store: lifecycle.store }, threadId);
	}

	const engine = lifecycle.engine();
	const link = lifecycle.store.getThread(threadId);
	const task = link && engine?.store.getTaskById(link.taskId);

	// A reference thread is the user's own session: its turns never count or stop the task.
	if (!engine || !link || !task || link.presetName === REFERENCE_PRESET) {
		return false;
	}

	return engine.versions.serialize(task.projectId, async () => {
		const core = await coreTaskOf(engine, link.taskId);

		if (!core || !RUNNING.includes(core.stageName)) {
			return false;
		}

		const settings = engine.store.settingsConfigured(task.projectId)
			? engine.store.getSettings(task.projectId)
			: null;
		const limit = limitOf(core.data.tokenLimit, settings?.tokenBudget ?? null);
		const used = taskTokens(engine.store, link.taskId);

		// The 80% warning also while an effect runs (ADR 0076): a comment only, the effect is not disturbed.
		if (core.effectName || !overBudget(used, limit)) {
			warnNear(lifecycle, link.taskId, used, limit);

			return false;
		}

		const answer = await engine.core.call(core.id, InternalEffect.OverBudget, {
			expectedCounter: core.counter,
		});

		if (answer.ok) {
			engine.publish(CHANGED_CHANNEL, {});
		}

		return answer.ok;
	});
};
