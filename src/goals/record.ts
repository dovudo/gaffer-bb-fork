import { type PrStatus, prStatus } from "../pr/index.js";
import type { Store } from "../store/index.js";
import { goalState } from "./schema.js";
import type { GoalRecord, GoalState } from "./types.js";

export type GoalStore = Pick<
	Store,
	| "getGoalBranch"
	| "putGoalBranch"
	| "saveGoalState"
	| "getPrStatus"
	| "savePrStatus"
>;

const parsed = (text: string): GoalState => {
	try {
		return goalState.parse(JSON.parse(text));
	} catch {
		return goalState.parse({});
	}
};

export const emptyState = (): GoalState => goalState.parse({});

export const readGoal = (
	store: Pick<Store, "getGoalBranch">,
	goalId: string,
): GoalRecord | undefined => {
	const row = store.getGoalBranch(goalId);

	return row
		? {
				goalId,
				branch: row.branch,
				ownerSet: row.ownerSet,
				state: parsed(row.state),
			}
		: undefined;
};

// Reads, changes and saves the state in one go (SQLite calls are synchronous).
export const updateGoal = (
	store: Pick<Store, "getGoalBranch" | "saveGoalState">,
	goalId: string,
	change: (state: GoalState) => GoalState,
	at: number,
): GoalState | undefined => {
	const record = readGoal(store, goalId);

	if (!record) {
		return undefined;
	}

	const next = goalState.parse(change(record.state));

	store.saveGoalState(goalId, JSON.stringify(next), at);

	return next;
};

export const readPrStatus = (
	store: Pick<Store, "getPrStatus">,
	taskId: string,
): PrStatus | undefined => {
	const row = store.getPrStatus(taskId);

	if (!row) {
		return undefined;
	}

	const read = prStatus.safeParse(JSON.parse(row.data));

	return read.success ? read.data : undefined;
};

// Writes the status only when it changed; returns whether it did.
export const savePrStatus = (
	store: Pick<Store, "getPrStatus" | "savePrStatus">,
	taskId: string,
	status: PrStatus,
	at: number,
): boolean => {
	const text = JSON.stringify(prStatus.parse(status));
	const changed = store.getPrStatus(taskId)?.data !== text;

	store.savePrStatus(taskId, text, at);

	return changed;
};
