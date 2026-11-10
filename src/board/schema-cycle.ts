import { z } from "zod";

const count = z.number().int().min(0);

// The evaluator loop of a task as the panel shows it (ADR 0054). Only a task whose pinned flow has an evaluate
// stage and whose data carries loop counters has one; every other task has none and renders as before.
export const cycleView = z.object({
	// The round in progress; the last judged round while the task waits or is stopped.
	round: count,
	maxRounds: z.number().int().min(1),
	progress: z.object({ passed: count, total: count }),
	// Criteria passed after each judged round, oldest first.
	history: z.array(count),
	// Rounds in a row that moved no criterion; rounds in a row judged as major drift.
	stalled: count,
	majorDrift: count,
	// The evaluator's instructions for the next round, cut to 400 characters.
	nextHint: z.string().nullable(),
	// The task sits in the flow's waiting stage; `waitUntil` is an ISO time, `waitFor` what to check then.
	waiting: z.boolean(),
	waitUntil: z.string().nullable(),
	waitFor: z.string().nullable(),
	// The needs_human reason when the evaluator or a limit stopped the task.
	stopReason: z.string().nullable(),
});

// What a list row needs: "r2/6 · 3/4".
export const cycleBrief = z.object({
	round: count,
	maxRounds: z.number().int().min(1),
	passed: count,
	total: count,
});

export type CycleView = z.infer<typeof cycleView>;
export type CycleBrief = z.infer<typeof cycleBrief>;
