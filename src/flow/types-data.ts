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
	// An effect failed with an exception and the engine parked the task; cleared when the task leaves needs_human.
	effectError?: EffectError | null;
};
