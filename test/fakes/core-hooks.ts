import type { Task } from "gaffer";
import type { BoardData } from "../../src/flow/index.js";
import type { BeforeCall } from "./types.js";

// Test-only parts of the fake core over its task map, kept apart so core.ts stays small.
// `enter` is core.ts enterStage, so finish can apply a goto as the real core does when an effect returns a stage.
export const coreHooks = (
	tasks: Map<string, Task<BoardData>>,
	enter: (taskId: string, stageName: string) => void,
) => {
	let hook: BeforeCall | undefined;

	// Changes data only; the counter does not move (../gaffer api/update.ts).
	const update = async (
		taskId: string,
		change: (latest: BoardData) => BoardData,
	): Promise<void> => {
		const task = tasks.get(taskId);

		if (!task) {
			throw new Error(`task ${taskId} not found`);
		}

		task.data = change(structuredClone(task.data));
	};

	// Ends a running effect: clears effectName and effectState, then enters `goto` when given
	// (a finished displace lands in needs_human). Until called, an accepted effect stays running.
	const finish = (coreTaskId: string, goto?: string): void => {
		const task = tasks.get(coreTaskId);

		if (!task) {
			return;
		}

		// Only a success of the effect that failed clears its error (ADR 0013).
		if (task.lastError?.effectName === task.effectName) {
			task.lastError = null;
		}

		task.effectName = null;
		task.effectState = null;

		if (goto !== undefined) {
			enter(coreTaskId, goto);
		}
	};

	const onBeforeCall = (next: BeforeCall | undefined): void => {
		hook = next;
	};

	const beforeCall: BeforeCall = async (taskId, effectName) => {
		await hook?.(taskId, effectName);
	};

	return { update, finish, onBeforeCall, beforeCall };
};
