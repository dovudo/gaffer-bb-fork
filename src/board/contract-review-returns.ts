import { z } from "zod";
import { reviewDecision } from "./schema-review-lane.js";

// The notice of a task the check before Review sent back (ADR 0083): the owner may dismiss it.
export const reviewReturnContract = {
	reviewReturnDismiss: {
		input: z.object({ key: z.string() }).strict(),
		output: z.object({ ok: z.boolean() }),
	},
	// The decision packet of a Review task (ADR 0084); null when the task is not in a Review stage.
	reviewDecision: {
		input: z.object({ key: z.string() }).strict(),
		output: reviewDecision.nullable(),
	},
};
