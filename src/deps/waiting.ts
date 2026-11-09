import { Stage, type Store } from "../store/index.js";

export type DepStore = Pick<Store, "blockersOf" | "getPlanData">;

export type Waiting = {
	// Blockers that are not done yet (a canceled one is listed in `canceled` as well).
	keys: string[];
	canceled: string[];
};

// What a task waits for: blockers that are not done. Only done releases a dependent (ADR 0042).
export const waitingOn = (store: DepStore, taskId: string): Waiting => {
	const open = store
		.blockersOf(taskId)
		.filter((blocker) => blocker.stage !== Stage.Done);

	return {
		keys: open.map((blocker) => blocker.key),
		canceled: open
			.filter((blocker) => blocker.stage === Stage.Canceled)
			.map((blocker) => blocker.key),
	};
};
