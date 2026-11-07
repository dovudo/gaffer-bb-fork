import { Column } from "../board/ui.js";

// Kanban stop menu, keyed by Column: callers pass kanbanColumnOf(stage), and a custom stage has no stop
// menu (ADR 0022). moveRefusalIn uses only MERGING_REFUSAL.

export const STOP_COLUMNS: readonly Column[] = [
	Column.Claiming,
	Column.Building,
	Column.Verifying,
	Column.Review,
];

export const MERGING_REFUSAL = "Merging into main — cannot be stopped";

export const stopRefusal = (column: Column, phase?: string | null) => {
	if (column === Column.Merging || phase === "merge" || phase === "resolve") {
		return MERGING_REFUSAL;
	}
	if (!STOP_COLUMNS.includes(column)) {
		return "Only a task being claimed, built, verified or in review can be stopped.";
	}

	return null;
};

export const stopAvailability = (column: Column, phase?: string | null) => {
	const reason = stopRefusal(column, phase);

	return reason === null
		? { available: true as const }
		: { available: false as const, reason };
};

const LOSS: Partial<Record<Column, string>> = {
	[Column.Claiming]:
		"The claim stops: its install or triage is dropped. The branch is kept.",
	[Column.Building]:
		"The running build stops and its uncommitted work is lost. The branch is kept.",
	[Column.Verifying]:
		"The running verify stops and its results are lost. The branch is kept.",
	[Column.Review]:
		"The pending review is released and its review packet is dropped. The branch is kept.",
};

export const stopLoss = (column: Column) => LOSS[column] ?? "";
