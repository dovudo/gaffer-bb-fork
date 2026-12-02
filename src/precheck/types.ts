import type { Contract } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";

// One mark of the check before Review (ADR 0083): met, not met, or not part of this flow or task.
export enum ReviewMark {
	Passed = "passed",
	Failed = "failed",
	NotRun = "notRun",
}

// Which marks the task's flow has: an AI review block, an evaluate block (ADR 0082).
export type Applies = { ai: boolean; evaluator: boolean };

// What the marks are read from: the task's data, its contract and its open blocking questions to the owner.
export type MarkInput = {
	data: BoardData;
	applies: Applies;
	contract: Contract | undefined;
	blocking: number;
};

// The four marks a Review card shows, the commit they are about, the musts passed and the owner's caveats.
export type Marks = {
	sha: string | null;
	checks: ReviewMark;
	ai: ReviewMark;
	evaluator: ReviewMark;
	questions: ReviewMark;
	passed: number;
	total: number;
	blocking: number;
	caveats: string[];
	// What the evaluator showed for the passed musts, by kind; what it could not check on the real system (null: it
	// did not say); the hand-check steps the card offers (ADR 0084).
	shown: string[];
	unchecked: string[] | null;
	steps: number;
};
