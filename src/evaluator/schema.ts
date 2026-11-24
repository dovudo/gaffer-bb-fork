import { z } from "zod";
import { evaluation, MAX_CRITERIA } from "../contract/index.js";
import { analysis } from "./analysis.js";
import { ownerBrief } from "./owner-brief.js";
import { reviewPacket } from "./review-packet.js";
import { Drift, Outcome } from "./types.js";

const note = (max: number) => z.string().trim().min(1).max(max);

// The evaluator's report (ADR 0052). Nullable fields may be left out.
export const verdict = z.strictObject({
	criteria: z
		.array(evaluation)
		.min(1)
		.max(MAX_CRITERIA)
		.describe(
			"One entry for every criterion of the contract: id, status (passed, failed or pending) and the evidence you saw",
		),
	verdict: z
		.enum(Outcome)
		.describe(
			"done: every criterion passed. continue: the builder must do more. wait: a criterion can only be checked later. owner: only the person can proceed",
		),
	next: note(4000)
		.nullable()
		.default(null)
		.describe(
			"For continue: what the builder must do next, naming the ids of the criteria still to do",
		),
	waitUntil: note(40)
		.nullable()
		.default(null)
		.describe(
			"For wait: ISO 8601 time with a zone, in the future and at most 24 hours ahead",
		),
	waitFor: note(1000)
		.nullable()
		.default(null)
		.describe("For wait: what to check when the wait is over"),
	question: note(2000)
		.nullable()
		.default(null)
		.describe("For owner: one concrete action or question for the person"),
	...ownerBrief.shape,
	blocking: z
		.boolean()
		.default(true)
		.describe(
			"For owner: true (default) when the work cannot go on without the answer and the task stops for the person; false when the remaining criteria can go on, so the question joins the owner's queue and you also give `next` naming the criteria still to do",
		),
	gate: z
		.boolean()
		.default(false)
		.describe(
			"For done: true when a gated action (deploy, send, spend, delete) is still needed and a person must do it",
		),
	drift: z
		.enum(Drift)
		.describe(
			"none, minor (a few unrelated changes) or major (out-of-scope list or a gate touched, or large unrelated work)",
		),
	analysis: analysis
		.nullable()
		.default(null)
		.describe(
			"Required when this report stops the task for a person (the last two rounds moved no criterion, the rounds are used up, or a second major drift): an IS / IS NOT table for What, Where, When and Extent, the most likely cause and the cheapest test to confirm it",
		),
	driftNote: note(2000)
		.nullable()
		.default(null)
		.describe(
			"Name each drifting file or action; required unless drift is none",
		),
	...reviewPacket.shape,
});
