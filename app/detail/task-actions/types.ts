import type {
	Priority,
	TaskDetail,
	WriteResult,
} from "../../../src/board/ui.js";
import type { DangerHandlers, StopTarget } from "../../actions/index.js";

/** Same signature as `act` from useBoard, so board refetches follow detail actions. */
export type Act = <Result>(action: () => Promise<Result>) => Promise<Result>;

/** The edit RPCs return the error message to show inline, or null on success. */
export type Edit<Value> = (value: Value) => Promise<string | null>;

export interface TaskChange {
	title?: string;
	priority?: Priority;
	labels?: string[];
}

export interface WriteOptions {
	inline?: boolean;
}

/** The panel's request helpers; each takes a ticket and drops a response for a task no longer selected. */
export interface TaskActionHelpers {
	mutate(key: string, call: () => Promise<TaskDetail>): Promise<string | null>;
	write(
		call: (key: string, version: number) => Promise<WriteResult>,
		options?: WriteOptions,
	): Promise<string | null>;
	approve(key: string): Promise<void>;
	remove(force: boolean): Promise<string | null>;
	investigate(): Promise<string | null>;
}

/** What the sections can do to the task shown. Actions returning a string give the error message to show inline, or null. */
export interface TaskActions {
	approve(): Promise<void>;
	requestChanges(comment: string): Promise<string | null>;
	revert(cancel: boolean): Promise<string | null>;
	adopt(): Promise<string | null>;
	comment(body: string): Promise<string | null>;
	retry(): Promise<string | null>;
	/** Sends a task the token budget stopped back to its stage under a new, higher limit. */
	continueBudget(limit: number): Promise<string | null>;
	resolveConflicts(): Promise<string | null>;
	rebuild(): Promise<string | null>;
	cancel(): Promise<string | null>;
	markMerged(force: boolean): Promise<string | null>;
	editDescription: Edit<string>;
	update: Edit<TaskChange>;
	stop(to: StopTarget): Promise<string | null>;
	investigate(): Promise<string | null>;
	/**
	 * A spec-only action through the `runAction` RPC; `comment` is a NeedsComment action's change request (ADR 0025),
	 * `label` the shown name its success toast uses for an action actionToast does not know.
	 */
	runAction(
		effect: string,
		comment?: string,
		label?: string,
	): Promise<string | null>;
	danger: DangerHandlers;
}
