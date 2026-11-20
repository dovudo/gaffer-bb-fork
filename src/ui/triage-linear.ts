import { SyncPhase } from "../sync/part.js";

// The Linear half of a run (ADR 0073); null for a run without it.
export type TriageLinearView = {
	phase: SyncPhase;
	note: string | null;
	created: number;
	// Absent from an older server.
	pending?: number;
} | null;

export const linearRunning = (linear: TriageLinearView | undefined) =>
	linear?.phase === SyncPhase.Running;

// The header line's Linear part while the run goes.
export const linearGoing = (linear: TriageLinearView | undefined) => {
	if (!linear) {
		return "";
	}

	return linear.phase === SyncPhase.Running
		? ", Linear — идёт…"
		: ", Linear готов";
};

// The header line's Linear part after the run: «Linear: 12 ждут (3 новых)», or why it was left out.
export const linearFound = (linear: TriageLinearView | undefined) => {
	if (!linear || linear.phase === SyncPhase.Running) {
		return "";
	}

	if (linear.phase === SyncPhase.Done) {
		return `, Linear: ${linear.pending ?? linear.created} ждут (${linear.created} новых)`;
	}

	return linear.phase === SyncPhase.Skipped
		? `. Linear пропущен: ${linear.note ?? ""}`
		: `. Linear: ${linear.note ?? "ошибка"}`;
};
