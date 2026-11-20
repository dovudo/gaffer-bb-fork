import type { z } from "zod";
import type { brief } from "./schema.js";

// The role of a briefer thread (`gafferRole` metadata and its preset name) and its one tool (ADR 0069).
export const BRIEFER_ROLE = "briefer";
export const BRIEF_TOOL = "gaffer_brief";

// At most this many briefers run at a time; each gets this long to hand over its brief.
export const MAX_RUNNING = 2;
export const BRIEF_TIMEOUT_MS = 5 * 60_000;
// A refused report is answered with its problems this many times; the next refusal gives the brief up.
export const MAX_REFUSALS = 2;

export type Brief = z.infer<typeof brief>;

// A stage action as the briefer may offer it: its id, its Russian label and what it does, and whether the
// agent gets a text with it (then an option's `message` is that text).
export type BriefAction = {
	effect: string;
	label: string;
	does: string;
	takesText: boolean;
};

// What the tool checks a report against, stored with the running brief.
// `rules`: the ids of the owner rules the brief was given (ADR 0077); absent from an older row.
export type BriefContext = {
	actions: { effect: string; takesText: boolean }[];
	rules: number[];
};

// An enabled owner rule that may cover the task's stop (ADR 0077): the global ones and the project's own.
export type BriefRule = { id: number; text: string };

export type BriefCriterion = {
	id: string;
	text: string;
	status: string;
	evidence: string | null;
};

export type BriefComment = { author: string; at: string; body: string };

export type AskedQuestion = {
	id: number;
	question: string;
	blocking: boolean;
	answer: string | null;
	options: string[];
};

// Everything the briefer is told about the task; trimmed by factsOf.
export type BriefFacts = {
	key: string;
	title: string;
	description: string;
	goal: string | null;
	criteria: BriefCriterion[];
	stage: string;
	stageTitle: string;
	parked: boolean;
	reason: string | null;
	actions: BriefAction[];
	comments: BriefComment[];
	questions: AskedQuestion[];
	waitingSince: number | null;
	now: number;
	directory: string;
	branch: string | null;
	workerThreadId: string | null;
	workerTail: string | null;
	rules: BriefRule[];
};

// Where the briefer runs: the bb project, the task's directory and its machine.
export type BriefPlace = {
	bbProjectId: string;
	directory: string;
	machineId: string | null;
	// The briefer thread starts hidden in bb: the project's `threads` setting is tidy (ADR 0072).
	hidden: boolean;
};

export type Gathered = { facts: BriefFacts; place: BriefPlace };
