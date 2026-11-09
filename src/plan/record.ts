import type { Store } from "../store/index.js";
import { planRecord } from "./schema.js";
import { type PlanRecord, PlanStatus } from "./types.js";

export type RecordStore = Pick<Store, "getPlanData" | "savePlanData">;

export const readRecord = (
	store: RecordStore,
	epicId: string,
): PlanRecord | undefined => {
	const data = store.getPlanData(epicId);

	return data === undefined ? undefined : planRecord.parse(JSON.parse(data));
};

export const writeRecord = (
	store: RecordStore,
	epicId: string,
	record: PlanRecord,
): void => {
	store.savePlanData(epicId, JSON.stringify(planRecord.parse(record)));
};

// Reads, changes and saves in one step (SQLite calls are synchronous, so no other write sits between).
export const updateRecord = (
	store: RecordStore,
	epicId: string,
	change: (record: PlanRecord) => PlanRecord,
): PlanRecord => {
	const record = readRecord(store, epicId);

	if (!record) {
		throw new Error(`task ${epicId} has no plan`);
	}

	const next = change(record);

	writeRecord(store, epicId, next);

	return next;
};

export const newRecord = (goal: string, notes: string): PlanRecord => ({
	goal,
	notes,
	round: 1,
	status: PlanStatus.Planning,
	draft: null,
	previous: null,
	feedback: null,
	model: null,
	threadId: null,
	error: null,
	start: false,
});
