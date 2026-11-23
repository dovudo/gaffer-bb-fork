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
