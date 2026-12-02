// What the Focus decision card reads of a task and how it writes (ADR 0093, 0094). The page reads and writes over
// RPC, the plugin server (`bb gaffer-bb queue`/`decide`) through the board's own handlers: one assembly for both.
import type { QuestionViewData } from "../board/contract-questions.js";
import type { ReviewDecision, TaskDetail } from "../board/ui.js";
import type { ActResult, HermesAct } from "../hermes/act-types.js";
import type { HermesCardView } from "../hermes/view.js";
import type { AcceptRow } from "./accept-all.js";
import type { OwnerBrief, OwnerOption } from "./decision-owner.js";
import type { DecisionPort } from "./decision-run.js";
import type { DecisionBrief } from "./decision-types.js";

// The detail, the decision card's brief (null outside it), the recommending row of «Принять все рекомендации»
// (null without a ready brief), the Review packet and the mirrored Hermes card (null for any other task).
export type CardModel = {
	detail: TaskDetail;
	decision: DecisionBrief | null;
	accept: AcceptRow | null;
	packet: ReviewDecision | null;
	hermes: HermesCardView | null;
};

export type FocusReads = {
	task: (key: string) => Promise<TaskDetail>;
	questions: (key: string) => Promise<readonly QuestionViewData[]>;
	packet: (key: string) => Promise<ReviewDecision | null>;
	hermes: (key: string) => Promise<HermesCardView | null>;
};

// The writes of one task: a stage action (its own control for a built-in one, else runAction) and an owner
// question's answer (DecisionPort), its Hermes card, a comment to its agent, its triage proposal's start. Each
// resolves to null when it went through, else the refusal in words (the answer and the Hermes calls say it).
export type FocusWrites = DecisionPort & {
	hermesAnswer: (
		choices: Record<string, number>,
		text: string | null,
	) => Promise<ActResult>;
	hermesAct: (act: HermesAct) => Promise<ActResult>;
	comment: (text: string) => Promise<string | null>;
	start: () => Promise<string | null>;
	// An answer of the brief's recommending row went through (the page offers «Не спрашивать о таком?»).
	answered?: (owner: OwnerBrief, option: OwnerOption) => void;
};
