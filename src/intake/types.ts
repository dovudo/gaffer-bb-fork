import type { Draft } from "../contract/index.js";
import type { PlanFlow } from "../plan/types.js";

// Where an interview is: asking, waiting for the person to review the brief, or over (ADR 0051).
export enum IntakeStatus {
	Interviewing = "interviewing",
	Proposed = "proposed",
	Approved = "approved",
	Discarded = "discarded",
	Failed = "failed",
}

// One task, or several results that go to the planner.
export enum BriefSize {
	Task = "task",
	Goal = "goal",
}

// The thread's role in its metadata (`gafferRole`), and the tool names.
export const INTAKE_ROLE = "intake";
export const INTAKE_ASK_TOOL = "gaffer_intake_ask";
export const INTAKE_PROPOSE_TOOL = "gaffer_intake_propose";
export const INTAKE_SKILL = "gaffer-intake";

// What handles a risk the pre-mortem found (ADR 0062); besides these words, a criterion id.
export enum HandledBy {
	Gate = "gate",
	Assumption = "assumption",
	OutOfScope = "outOfScope",
}

export type Risk = { risk: string; handledBy: string };

export type Option = { label: string; consequence: string };

export type Question = {
	question: string;
	options: Option[];
	allowFreeText: boolean;
};

// What the interview hands over: the contract draft plus what the task needs around it.
export type Brief = {
	title: string;
	description: string;
	size: BriefSize;
	flow: PlanFlow;
	contract: Draft;
	// Ids of the criteria the model added on its own initiative; the person approves or strikes them.
	proposedCriteria: string[];
	// Kepner-Tregoe potential problem analysis (ADR 0062): the likely reasons the task fails, each handled somewhere.
	risks: Risk[];
	questionsAsked: number;
};

// Where the interviewer works; a clone is deleted when the session ends, a project's own directory never.
export type Workspace = { root: string; directory: string; clone: boolean };

export type Session = {
	id: string;
	projectId: string;
	threadId: string | null;
	status: IntakeStatus;
	text: string;
	question: Question | null;
	brief: Brief | null;
	asked: number;
	workspace: Workspace | null;
	taskKey: string | null;
	error: string | null;
	model: string | null;
	// The preset the owner chose for the task (ADR 0092); null is the project's.
	presetOverride: string | null;
	createdAt: string;
	updatedAt: string;
};
