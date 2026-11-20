import { z } from "zod";
import { Verdict } from "./types.js";

// What the review agent hands over: one verdict per task it was given (ADR 0079).
export const reviewReport = z.strictObject({
	verdicts: z
		.array(
			z.strictObject({
				key: z.string(),
				verdict: z.enum(Verdict),
				// For the owner: plain Russian, no paths or identifiers.
				why: z.string().trim().max(160),
				// For whoever checks: commits, files, other tasks; folded on the card.
				evidence: z.string().trim().max(300),
				// For a duplicate: the key of the task it repeats.
				duplicateOf: z.string().optional(),
			}),
		)
		.min(1),
});

export type ReviewReport = z.infer<typeof reviewReport>;
