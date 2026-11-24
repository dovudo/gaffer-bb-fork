import type { VerifyResult } from "./types.js";

// What the reviewer sees; approve checks that the branch head is still reviewedSha.
export type Review = {
	reviewedSha: string;
	commits: string[];
	diffStat: string;
	verify: VerifyResult[];
};

export type AiVerdict = { sha: string; verdict: "passed" | "skipped_docs" };

// The effect that threw and what it said; set while the engine's parking keeps a task in needs_human (ADR 0013).
export type EffectError = { effect: string; message: string };

export type BoardData = {
	taskId: string;
	repoPath?: string;
	worktreePath?: string;
	branch?: string;
	threadId?: string;
	attempts?: number;
	reason?: string | null;
	// A builder agent's question on its way to a person (the `ask` block); consumed by the effect (ADR 0045).
	question?: string | null;
	review?: Review | null;
	mergedSha?: string | null;
	// The base the merge went to; revert targets it.
	mergedBranch?: string | null;
	baseSha?: string | null;
	// The pin (ADR 0016): a flow_versions id; null or missing is KANBAN_SPEC.
	flowVersionId?: number | null;
	// The AI review round of the current cycle; null after a pass or a hand-off to a person.
	aiReviewRound?: number | null;
	// Set when the AI review passed or was skipped for docs, bound to the commit it judged (ADR 0042).
	aiVerdict?: AiVerdict | null;
	// The pull request of a task delivered with delivery pr (ADR 0042); state is gh's OPEN, MERGED or CLOSED.
	prUrl?: string | null;
	prNumber?: number | null;
	prState?: string | null;
	// The task works in a plain directory (workdir block): no branch, no commits, no merge.
	noGit?: boolean;
	// This task's own token limit, set by "continue with a new limit"; it wins over the project's tokenBudget.
	tokenLimit?: number | null;
	// The stage the task was in when the budget stopped it; set only while it waits in needs_human.
	budgetStage?: string | null;
	// The evaluator loop (ADR 0052). The number of rounds the evaluator has sent back to the builder so far.
	evalRound?: number;
	// The evaluator's instructions for the next builder round; the fresh build reads them, the next evaluation replaces them.
	evalNext?: string | null;
	// How many criteria were passed after each round, oldest first.
	evalProgress?: number[];
	// Rounds in a row that moved no criterion.
	evalStalled?: number;
	// Rounds in a row the evaluator judged as major drift.
	evalMajorDrift?: number;
	// A different approach was already demanded since the last progress.
	evalPivoted?: boolean;
	// The builder's last round was cut by the round token limit; the evaluator is told.
	evalCut?: boolean;
	// The evaluator's last verdict was `done`, for this commit of the branch (null for a task without git). The
	// approval gate's auto-approve needs it for a task with a contract; any other outcome removes it (ADR 0056).
	judgedDone?: { sha: string | null };
	// Set by a `wait` verdict: when and what to check; the engine wakes the task when the time has passed (ADR 0053).
	waitUntil?: string | null;
	waitFor?: string | null;
	// The waits the task has had since it started (or was last done or put back in the backlog); capped (ADR 0053).
	waitCount?: number;
	// A person stopped the task back into the queue: the queue leaves it until Start or another move (ADR 0059).
	held?: boolean;
	// The engine gave up starting the task from the queue after repeated errors: what the last one said.
	queueError?: string | null;
	// When the task entered the queue stage, tied to the core counter it was stamped at (ADR 0059).
	queuedAt?: { counter: number; at: number };
	// An effect failed with an exception and the engine parked the task; cleared when the task leaves needs_human.
	effectError?: EffectError | null;
	// Merge conflicts the engine sent back to the builder by itself, over the task's life (ADR 0066).
	conflictResolves?: number;
	// The watchdog nudged the task once in this stage visit (ADR 0086): `visit` is the core's enteredAt of the visit,
	// `at` the time. A later visit has another enteredAt, so an old mark means nothing.
	stuckNudge?: { visit: number; at: number } | null;
	// The check before Review passed (ADR 0083): the commit it was about and what the owner accepts with the result.
	// Set with the evaluator's `done`, removed with the loop's counters (resetEvaluation).
	preCheck?: PreCheck;
};

// With the evaluator's own words for the owner's Review card when its `done` gave them (ADR 0084).
export type PreCheck = {
	sha: string | null;
	caveats: string[];
	howToCheck?: { step: string; expected: string }[];
	unchecked?: string[];
	risks?: { file: string; why: string }[];
};
