import type { LayoutAction } from "../board/ui.js";
import type { OwnerOption } from "../ui/index.js";

// A task's stop as the rule runner sees it (ADR 0077): the core counter, stage and stop reason, the stage's
// actions, whether an effect still runs, and the facts of the stops no rule may decide.
export type RuleStop = {
	counter: number;
	stage: string;
	reason: string | null;
	actions: readonly LayoutAction[];
	busy: boolean;
	budget: boolean;
	goal: boolean;
};

// What the runner needs from the board: a task's stop, and the card's «Ответить» with one option of its brief
// (the refusal, or null when it went through).
export type RulePort = {
	stop: (taskId: string) => Promise<RuleStop | null>;
	run: (taskId: string, option: OwnerOption) => Promise<string | null>;
};

export enum Verdict {
	Apply = "apply",
	Hard = "hard",
	Loop = "loop",
	Off = "off",
}

// A rule is disabled after this many "this was wrong" marks.
export const MAX_WRONG = 2;
