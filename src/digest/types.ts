import type { Ask } from "../notify/index.js";

// A task as the digest names it.
export type DigestTask = { key: string; title: string };

// A task that waits for the owner, with what it asks (ADR 0074).
export type DigestWaiting = DigestTask & {
	question: string;
	recommended: string | null;
	since: number;
};

// A task in a lane where the machine works, without moving for STUCK_MS.
export type DigestStuck = DigestTask & { lane: string; since: number };

// The stops Gaffer handled by itself in the period, by kind.
// `rules`: stops decided by the owner's rules, `ruleIds` the numbers of those rules (ADR 0077).
export type DigestHandled = {
	outages: number;
	conflicts: number;
	briefs: number;
	rules: number;
	ruleIds: number[];
};

export type DigestTokens = { project: string; tokens: number };

// A goal that changed in the period and the total tokens of its tasks (ADR 0076).
export type DigestGoal = DigestTask & { tokens: number };

// «Сводка»: what happened between `since` and `until` and what waits now.
export type Digest = {
	since: number;
	until: number;
	done: DigestTask[];
	waiting: DigestWaiting[];
	handled: DigestHandled;
	stuck: DigestStuck[];
	tokens: DigestTokens[];
	goals: DigestGoal[];
	// Backlog tasks the weekly review flagged in the period, still waiting in the Inbox (ADR 0079).
	backlog: number;
	// Whether the token counts are differences of totals kept at `since` (exact) or the threads started since.
	tokensExact: boolean;
};

// A moment the digest counts from (the last push or the owner's last look) and the token totals then.
export type DigestMark = { at: number; tokens: Record<string, number> };

// The ask of a task's current stop; null when the engine does not know the task.
export type AskOfTask = (taskId: string) => Promise<Ask | null>;
