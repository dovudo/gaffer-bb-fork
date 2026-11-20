import type { DigestReads } from "./sql.js";
import type {
	AskOfTask,
	Digest,
	DigestMark,
	DigestTokens,
	DigestWaiting,
} from "./types.js";

// A task in a lane where the machine works counts as stuck after this long without moving.
export const STUCK_MS = 6 * 60 * 60_000;
// Without a mark the digest covers the last day.
export const DAY_MS = 24 * 60 * 60_000;

const NEEDS_YOU = ["needsYou"];
const MACHINE = ["planning", "working", "checking", "pr"];

// The comments Gaffer writes when it handles a stop by itself (src/engine/outage.ts, conflict.ts).
export const RETRIED = "retried it by itself";
export const RESOLVING = "sent the agent to resolve it by itself";

const iso = (at: number) => new Date(at).toISOString();

// Tokens since the mark: the growth of each project's total, or, without totals kept then, the threads started since.
const tokensSince = (
	reads: DigestReads,
	mark: DigestMark | undefined,
	since: number,
) => {
	if (!mark) {
		return { tokens: reads.tokens(iso(since)), tokensExact: false };
	}

	const tokens: DigestTokens[] = reads
		.tokens()
		.map((row) => ({
			project: row.project,
			tokens: Math.max(0, row.tokens - (mark.tokens[row.project] ?? 0)),
		}))
		.filter((row) => row.tokens > 0);

	return { tokens, tokensExact: true };
};

// Each project's token total now, kept with a mark.
export const tokenTotals = (reads: DigestReads): Record<string, number> =>
	Object.fromEntries(reads.tokens().map((row) => [row.project, row.tokens]));

// What happened since `mark` (or the last day) and what waits now, read from the store (ADR 0074).
export const composeDigest = async (
	reads: DigestReads,
	ask: AskOfTask,
	mark: DigestMark | undefined,
	now: number,
): Promise<Digest> => {
	const since = mark?.at ?? now - DAY_MS;
	const waiting: DigestWaiting[] = [];
	const ruled = reads.ruleUsesSince(since);

	for (const visit of reads.openIn(NEEDS_YOU)) {
		const asked = await ask(visit.taskId);

		waiting.push({
			key: visit.key,
			title: visit.title,
			question: asked?.question ?? visit.title,
			recommended: asked?.recommended ?? null,
			since: visit.since,
		});
	}

	return {
		since,
		until: now,
		done: reads.doneSince(since),
		waiting,
		handled: {
			outages: reads.saidSince(iso(since), RETRIED),
			conflicts: reads.saidSince(iso(since), RESOLVING),
			briefs: reads.briefsSince(iso(since)),
			rules: ruled.length,
			ruleIds: [...new Set(ruled)].sort((a, b) => a - b),
		},
		stuck: reads
			.openIn(MACHINE)
			.filter((visit) => now - visit.since >= STUCK_MS)
			.map(({ key, title, lane, since: at }) => ({
				key,
				title,
				lane,
				since: at,
			})),
		...tokensSince(reads, mark, since),
		goals: reads.goalTokens(iso(since)),
		backlog: reads.backlogFlaggedSince(since),
	};
};

// Nothing happened and nothing waits: the daily push is not sent.
export const quiet = (digest: Digest) =>
	digest.done.length === 0 &&
	digest.waiting.length === 0 &&
	digest.stuck.length === 0 &&
	digest.backlog === 0 &&
	digest.handled.outages +
		digest.handled.conflicts +
		digest.handled.briefs +
		digest.handled.rules ===
		0;
