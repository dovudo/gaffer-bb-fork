import { HermesPhase } from "../hermes/triage-types.js";
import { Phase } from "../triage/types.js";
import {
	linearFound,
	linearGoing,
	linearRunning,
	type TriageLinearView,
} from "./triage-linear.js";

// The Hermes half of a run (ADR 0071); null for a run without Hermes.
export type TriageHermesView = {
	phase: HermesPhase;
	note: string | null;
	waiting: number;
	working: number;
} | null;

// The run as the app reads it (RPC `triageRun`); only what the header line and the summary need.
export type TriageRunView = {
	phase: Phase;
	error: string | null;
	total: number;
	checked: number;
	stale: boolean;
	proposals: { status: string }[];
	hermes: TriageHermesView;
	// Absent from an older server.
	linear?: TriageLinearView;
};

const threadsGo = (run: TriageRunView) =>
	run.phase !== Phase.Done && run.phase !== Phase.Failed;

// Whether the run still goes, either half (the app polls while it does).
export const triageRunning = (run: TriageRunView | null): boolean =>
	run !== null &&
	!run.stale &&
	(threadsGo(run) ||
		run.hermes?.phase === HermesPhase.Running ||
		linearRunning(run.linear));

const THREADS: Partial<Record<Phase, string>> = {
	[Phase.Failed]: "треды — ошибка",
	[Phase.Done]: "треды готовы",
	[Phase.Proposals]: "треды — пишу предложения…",
};

const HERMES_GOING: Record<HermesPhase, string> = {
	[HermesPhase.Running]: ", Hermes — идёт…",
	[HermesPhase.Done]: ", Hermes готов",
	[HermesPhase.Skipped]: ", Hermes пропущен",
	[HermesPhase.Failed]: ", Hermes — ошибка",
};

const threadsPart = (run: TriageRunView) =>
	THREADS[run.phase] ??
	(run.phase === Phase.Triage
		? `треды ${run.checked}/${run.total}`
		: "треды — начинаю…");

const hermesFound = (hermes: TriageHermesView) => {
	if (hermes === null || hermes.phase === HermesPhase.Running) {
		return "";
	}

	if (hermes.phase === HermesPhase.Done) {
		return `, ${hermes.waiting + hermes.working} в Hermes`;
	}

	return hermes.phase === HermesPhase.Skipped
		? `. Hermes пропущен: ${hermes.note ?? ""}`
		: `. Hermes: ${hermes.note ?? "ошибка"}`;
};

// The compact line in the header: progress of both halves while a run goes, then what it found. Null when there
// is no run.
export const triageLine = (run: TriageRunView | null): string | null => {
	if (run === null) {
		return null;
	}

	if (run.stale) {
		return "Поиск прерван перезапуском Gaffer";
	}

	if (triageRunning(run)) {
		return `Ищу незаконченное: ${threadsPart(run)}${run.hermes ? HERMES_GOING[run.hermes.phase] : ""}${linearGoing(run.linear)}`;
	}

	const gaffer =
		run.phase === Phase.Failed
			? "в Gaffer — ошибка, см. сводку"
			: `${run.proposals.length} в Gaffer`;

	return `Найдено: ${gaffer}${hermesFound(run.hermes)}${linearFound(run.linear)}`;
};
