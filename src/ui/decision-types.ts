// The decision card of a task under "Needs you": one question in Russian, what happened, a few options with their
// consequences, a recommended one, and an answer box. Everything else is folded, never dropped.
import type { BriefView } from "../board/schema-brief.js";
import type { LayoutAction } from "../board/ui.js";
import type { AutoRetry } from "./needs-you-ask.js";
import type { QuestionItem } from "./questions.js";

export enum BriefKind {
	// An owner question of the queue waits for an answer.
	Question = "question",
	// The engine parked the task (needs_human) for a reason that is not a queued question.
	Stop = "stop",
	// A model, agent or server could not be reached; gaffer retries by itself.
	Outage = "outage",
	// An attention stage (check, review) waits for the person to take the result.
	Result = "result",
}

export enum OptionRun {
	// Runs one of the stage's actions.
	Effect = "effect",
	// Answers the card's question with the option's label (an agent's option, ADR 0068).
	Choice = "choice",
}

export type BriefOption = {
	id: string;
	label: string;
	consequence: string;
	// The asker's own label and consequence when the card cut them; hover shows them whole.
	full?: { label: string; consequence: string };
	// Merges a branch or throws work away: takes a second press.
	confirm: boolean;
} & (
	| { run: OptionRun.Effect; effect: string; needsText: boolean }
	| { run: OptionRun.Choice }
);

export enum AnswerTo {
	// questionAnswer; `next` runs after it when the answer only waits for the next round.
	Question = "question",
	// A stage action that takes the text as its comment (`answer`, `rework`).
	Effect = "effect",
}

export type AnswerTarget =
	| { to: AnswerTo.Question; questionId: number; next: string | null }
	| { to: AnswerTo.Effect; effect: string };

export type DecisionBrief = {
	kind: BriefKind;
	// The card's small header: what kind of decision this is.
	label: string;
	// For a question: whether it blocks the task, and when it was asked.
	blocking: boolean | null;
	askedAt: number | null;
	// At most two short lines.
	happened: string[];
	question: string;
	// At most three; the rest of the stage's actions are in `more`.
	options: BriefOption[];
	recommendedId: string | null;
	// Why the agent recommends that option, when it said.
	why: string | null;
	freeText: boolean;
	answer: AnswerTarget | null;
	// "Решу позже": the stage's backlog action, when it offers one.
	later: BriefOption | null;
	more: BriefOption[];
	// The raw facts, shown folded; `reviewer`: the last review ran on the fallback reviewer (ADR 0076).
	folded: { reason: string | null; reviewer?: string | null };
	// A merge conflict: the card shows the conflict buttons.
	conflict: boolean;
	retry: AutoRetry | null;
	// The briefer's brief of the current stop (ADR 0069) and the task it is for; absent from the pure brief.
	owner?: BriefView | null;
	taskKey?: string;
};

// An agent's option on a question (ADR 0068); absent on older questions.
export type QuestionChoice = { label: string; consequence: string };

export type BriefQuestion = QuestionItem & {
	context?: string | null;
	options?: QuestionChoice[] | null;
	// 0-based index into `options`.
	recommended?: number | null;
	why?: string | null;
};

export type BriefInput = {
	parked: boolean;
	reason: string | null;
	actions: readonly LayoutAction[];
	questions: readonly BriefQuestion[];
	comments: readonly { actor: string; body: string }[];
	conflict: boolean;
	// The engine's next retry of an outage (the detail's `outageRetry`); absent or null is unknown.
	retry?: AutoRetry | null;
};
