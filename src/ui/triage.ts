import { Phase } from "../triage/types.js";

// The run as the app reads it (RPC `triageRun`); only what the header line and the summary need.
export type TriageRunView = {
	phase: Phase;
	error: string | null;
	total: number;
	checked: number;
	stale: boolean;
	proposals: { status: string }[];
};

// The compact line in the header: progress while a run goes, then what it left. Null when there is no run.
export const triageLine = (run: TriageRunView | null): string | null => {
	if (run === null) {
		return null;
	}

	if (run.stale) {
		return "Triage: interrupted by a restart";
	}

	switch (run.phase) {
		case Phase.Failed:
			return "Triage: stopped, see the summary";
		case Phase.Done:
			return doneLine(run);
		case Phase.Proposals:
			return "Triage: writing proposals…";
		case Phase.Triage:
			return `Triage: checking ${run.checked}/${run.total}…`;
		default:
			return "Triage: starting…";
	}
};

const doneLine = (run: TriageRunView) => {
	const waiting = run.proposals.filter(
		(item) => item.status === "pending",
	).length;

	if (waiting > 0) {
		return `Triage: ${waiting} proposal${waiting === 1 ? "" : "s"} waiting in Needs you`;
	}

	return run.proposals.length > 0
		? "Triage: all proposals decided"
		: "Triage: nothing to propose";
};

// Whether the run still goes (the app polls while it does).
export const triageRunning = (run: TriageRunView | null): boolean =>
	run !== null &&
	!run.stale &&
	run.phase !== Phase.Done &&
	run.phase !== Phase.Failed;

type Preview = {
	total: number;
	inGaffer: number;
	outside: number;
	unchanged: number;
	cheap: string | null;
	strong: string | null;
	maxProposals: number;
};

// The confirmation's sentence: what a click will run.
export const previewText = (preview: Preview): string => {
	const base = `${preview.total} thread${preview.total === 1 ? "" : "s"} to check (${preview.inGaffer} already in Gaffer, ${preview.outside} outside)`;
	const models = `cheap model ${preview.cheap ?? "none available"}, strong model ${preview.strong ?? "none available"} for the unfinished ones, at most ${preview.maxProposals} proposals`;
	const same =
		preview.unchanged > 0
			? `. ${preview.unchanged} unchanged since the last check are skipped`
			: "";

	return `${base}, ${models}${same}.`;
};
