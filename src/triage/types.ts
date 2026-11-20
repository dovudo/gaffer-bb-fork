import type { HermesPart } from "../hermes/index.js";
import type { Brief } from "../intake/index.js";
import type { SyncPart } from "../sync/index.js";

// One click triage (ADR 0063): the unfinished work of bb threads outside Gaffer and of Gaffer tasks whose agent stopped.

export enum SourceKind {
	Thread = "thread",
	Task = "task",
}

// What the cheap model says about a source.
export enum Verdict {
	Finished = "finished",
	Unfinished = "unfinished",
	Unclear = "unclear",
}

export const MAX_PROPOSALS = 15;
export const BATCH = 10;
export const PROPOSAL_WIDTH = 3;

// A Gaffer task whose agent stopped, as the server wiring reads it from the store and the engine.
export type TaskSource = {
	taskId: string;
	key: string;
	title: string;
	description: string;
	stage: string;
	// The last stop reason the engine recorded (core data `reason`), if any.
	stopReason: string | null;
	goal: string | null;
	criteria: { id: string; text: string; status: string; priority: string }[];
	// The latest attached agent thread; the one whose end is judged.
	threadId: string;
	taskUpdatedAt: number;
	bbProjectId: string;
	bbProjectName: string;
};

export type ProjectRef = {
	id: string;
	prefix: string;
	name: string;
	bbProjectId: string | null;
};

// A thing to check: an outside thread or a Gaffer task.
export type Source = {
	kind: SourceKind;
	// The thread id, or the task id; the key of its triage mark.
	id: string;
	// What the models call it: the thread id, or the task key.
	ref: string;
	title: string;
	updatedAt: number;
	// `@thread:<id>` of the thread whose end is judged.
	link: string;
	threadId: string;
	bbProjectId: string;
	bbProjectName: string;
	task: TaskSource | null;
	// bb card (outside threads only).
	column: string | null;
	note: string | null;
	status: string;
	tail: string;
};

export type Gathered = {
	sources: Source[];
	skipped: number;
	running: number;
};

export type TriageItem = {
	ref: string;
	verdict: Verdict;
	stoppedAt: string;
	evidence: string;
};

// What a proposal holds (stored as JSON in `proposals.body`).
export type ProposalBody = {
	summary: string;
	plan: string[];
	brief: Brief;
	// Why the cheap model called it unfinished.
	stoppedAt: string;
	evidence: string;
	source: { kind: SourceKind; id: string; updatedAt: number; link: string };
	// The project key of the task, for the panel.
	taskKey: string;
};

export enum Phase {
	Models = "models",
	Scanning = "scanning",
	Triage = "triage",
	Proposals = "proposals",
	Done = "done",
	Failed = "failed",
}

export type RunProposal = {
	proposalId: string;
	taskKey: string;
	title: string;
	summary: string;
	kind: SourceKind;
};

export type RunSource = {
	ref: string;
	title: string;
	kind: SourceKind;
	state: string;
	link: string;
};

export type NoProject = {
	threadId: string;
	title: string;
	bbProjectId: string;
	bbProjectName: string;
};

export type TriageRun = {
	runId: string;
	startedAt: number;
	finishedAt: number | null;
	phase: Phase;
	error: string | null;
	days: number;
	cheap: string | null;
	strong: string | null;
	total: number;
	checked: number;
	counts: {
		finished: number;
		unfinished: number;
		unclear: number;
		skipped: number;
		errors: number;
		// Unfinished sources beyond the cap, left for the next run.
		overCap: number;
	};
	proposals: RunProposal[];
	unclear: RunSource[];
	noProject: NoProject[];
	errors: string[];
	// Set when the plugin restarted during the run, so it will never finish.
	stale: boolean;
	// The Hermes half (ADR 0071); null when Gaffer runs without it. Absent in runs saved before it.
	hermes: HermesPart | null;
	// The Linear half (ADR 0073); null without it. Absent in runs saved before it.
	linear: SyncPart | null;
};
