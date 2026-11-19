import { ActionKind, checkedCall } from "../engine/index.js";
import { EffectName } from "../flow/index.js";
import type { Task } from "../store/index.js";
import { addUserComment } from "./comment.js";
import { sayBy } from "./effect-run.js";
import { requireEngine } from "./guard.js";
import { layoutActions } from "./layout.js";
import { pinnedStage } from "./pinned-stage.js";
import type { BoardPorts } from "./types.js";

// The ops flow's needs_human stage names it `restart`.
const RESTART = "restart";

// The stage actions that carry a task's work on, in the order a proposal prefers them: a change request that
// can hold the plan, then the plain restarts.
const PREFERRED = [
	EffectName.Rework,
	RESTART,
	EffectName.Retry,
	EffectName.Rebuild,
	EffectName.Start,
];

export type Restart = { effect: string; label: string; stage: string };

// What the task's pinned stage offers, or null when none of the actions applies.
export const restartOf = async (
	ports: BoardPorts,
	task: Task,
): Promise<{ restart: Restart | null; stage: string }> => {
	const { pinned, stageId } = await pinnedStage(ports, task);
	const actions = layoutActions(pinned.spec, stageId);

	for (const effect of PREFERRED) {
		const found = actions.find((action) => action.effect === effect);

		if (found) {
			return {
				restart: { effect, label: found.label, stage: stageId },
				stage: stageId,
			};
		}
	}

	return { restart: null, stage: stageId };
};

// Runs the action through the engine's own checked call (built-in actions included: Start is one); a rework
// takes `plan` as its change request, written as the newest comment the rework reads.
export const runRestart = async (
	ports: BoardPorts,
	task: Task,
	restart: Restart,
	plan: string,
): Promise<void> => {
	const result = await checkedCall(
		requireEngine(ports),
		task.id,
		restart.effect,
		async (kind) => {
			if (kind === ActionKind.NeedsComment) {
				await addUserComment(ports, task, plan, false);
			}

			return undefined;
		},
	);

	if (!result.ok) {
		throw new Error(result.reason);
	}

	sayBy(ports, task, result.label);
};

// Cancels a task triage made, by the stage's own cancel action.
export const cancelTask = async (
	ports: BoardPorts,
	task: Task,
): Promise<void> => {
	const result = await checkedCall(
		requireEngine(ports),
		task.id,
		EffectName.Cancel,
		async () => undefined,
	);

	if (!result.ok) {
		throw new Error(result.reason);
	}

	sayBy(ports, task, result.label);
};
