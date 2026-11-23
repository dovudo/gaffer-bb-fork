import { z } from "zod";
// The enum's own file: the browser bundle reads this schema (as ui.ts does with goals/types.js).
import { ReviewMark } from "../precheck/types.js";

const count = z.number().int().min(0);
const mark = z.enum(ReviewMark);

// The marks of the check before Review (ADR 0083) on the commit they are about.
export const reviewMarks = z.object({
	sha: z.string().nullable(),
	checks: mark,
	ai: mark,
	evaluator: mark,
	questions: mark,
	// Musts passed and their number; the open blocking questions to the owner.
	passed: count,
	total: count,
	blocking: count,
	// What the owner accepts with the result («принять с оговоркой: …»).
	caveats: z.array(z.string()),
	// What was shown, by kind; what was not checked on the real system (null: the evaluator did not say); how many
	// hand-check steps the packet lists (ADR 0084).
	shown: z.array(z.string()),
	unchecked: z.array(z.string()).nullable(),
	steps: count,
});

// A task in a Review stage (ADR 0082): the stage's accept and send-back actions, whether it is a goal's plan, and
// the marks (none for a plan).
export const reviewView = z.object({
	accept: z.string(),
	back: z.string(),
	plan: z.boolean(),
	marks: reviewMarks.nullable(),
});

export type ReviewView = z.infer<typeof reviewView>;

// The check before Review sent the task back to work (ADR 0083): why, the round it is in now and the limit, and
// how many returns since it last reached Review. Shown until it reaches Review again or the owner dismisses it.
export const returnNotice = z.object({
	reason: z.string(),
	round: count,
	maxRounds: count,
	returns: count,
	at: z.number(),
});

export type ReturnNotice = z.infer<typeof returnNotice>;

const step = z.object({ step: z.string(), expected: z.string() });

// The decision packet of a Review task (ADR 0084): what was done, the hand-check steps (the evaluator's, else the
// criteria it left to the owner: `fallbackSteps`), the criteria with a line of evidence, what was not checked on the
// real system (null: not said), the diff size and the risky files (the evaluator's, else the largest changes:
// `fallbackRisks`), and the builder's thread.
export const reviewDecision = z.object({
	review: reviewView,
	done: z.array(z.string()),
	steps: z.array(step),
	fallbackSteps: z.boolean(),
	criteria: z.array(
		z.object({
			id: z.string(),
			text: z.string(),
			status: z.string(),
			kind: z.string(),
			want: z.boolean(),
			evidence: z.string().nullable(),
		}),
	),
	unchecked: z.array(z.string()).nullable(),
	diff: z.object({ files: count, added: count, removed: count }).nullable(),
	risks: z.array(z.object({ file: z.string(), why: z.string() })),
	fallbackRisks: z.boolean(),
	threadId: z.string().nullable(),
});

export type ReviewDecision = z.infer<typeof reviewDecision>;
