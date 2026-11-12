import { evalHint } from "./eval-hint.js";
import { type RecordStore, readRecord, updateRecord } from "./record.js";
import { type Plan, PlanStatus } from "./types.js";
import { validatePlan } from "./validate.js";

export const PLANNER_PRESET = "planner";
export const PROPOSE_TOOL = "gaffer_propose_plan";

export type ProposeStore = RecordStore & {
	getThread: (
		threadId: string,
	) => { taskId: string; presetName: string } | undefined;
};

// `hint` is a soft suggestion that rides with an accepted plan; it never refuses it.
export type Proposed =
	| { ok: true; plan: Plan; hint: string | null }
	| { ok: false; error: string };

// The planner's tool call. Only the thread the epic is waiting on may answer, and only while it is planning;
// anything else (a spoofed thread, a stale round) is refused. A bad plan is refused with every problem listed,
// so the planner fixes it in the same thread; the last good plan stays until a better one arrives.
export const proposePlan = (
	store: ProposeStore,
	threadId: string,
	input: unknown,
	maxTasks: number,
): Proposed => {
	const link = store.getThread(threadId);
	const record =
		link?.presetName === PLANNER_PRESET
			? readRecord(store, link.taskId)
			: undefined;

	if (!link || !record || record.threadId !== threadId) {
		return { ok: false, error: "this thread is not planning any goal" };
	}

	if (record.status !== PlanStatus.Planning) {
		return { ok: false, error: "planning of this goal is already over" };
	}

	const checked = validatePlan(input, maxTasks);

	if (!checked.ok) {
		return {
			ok: false,
			error: `The plan was not accepted. Fix these and call ${PROPOSE_TOOL} again:\n- ${checked.errors.join("\n- ")}`,
		};
	}

	updateRecord(store, link.taskId, (current) => ({
		...current,
		draft: checked.plan,
	}));

	return {
		ok: true,
		plan: checked.plan,
		hint: evalHint(record.goal, record.notes, checked.plan),
	};
};
