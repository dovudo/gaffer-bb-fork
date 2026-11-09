import type { FlowSpec } from "../spec/index.js";
import { stageOf } from "../versions/spec-read.js";
import { launches } from "./launches.js";
import { type DepStore, waitingOn } from "./waiting.js";

// Why an effect may not run now, or undefined. Only effects that start work are checked, and only when the
// task's stage lists them (the gate's own "not allowed" answers first otherwise). A goal (a task with a plan)
// never starts work itself: its tasks do.
export const launchRefusal = (
	store: DepStore,
	spec: FlowSpec,
	input: { taskId: string; stageId: string; effect: string },
): string | undefined => {
	const { taskId, stageId, effect } = input;

	if (
		!stageOf(spec, stageId)?.actions.includes(effect) ||
		!launches(spec, effect)
	) {
		return undefined;
	}

	if (store.getPlanData(taskId) !== undefined) {
		return `Gaffer: ${effect} is not for a goal; its tasks run, and replanning goes through the plan`;
	}

	const waiting = waitingOn(store, taskId);

	if (waiting.canceled.length > 0) {
		return `Gaffer: ${effect} is blocked: dependency ${waiting.canceled.join(", ")} was canceled; remove the dependency or reopen it`;
	}

	return waiting.keys.length > 0
		? `Gaffer: ${effect} waits for dependencies: ${waiting.keys.join(", ")} (not done yet)`
		: undefined;
};
