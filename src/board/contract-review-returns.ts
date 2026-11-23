import { z } from "zod";

// The notice of a task the check before Review sent back (ADR 0083): the owner may dismiss it.
export const reviewReturnContract = {
	reviewReturnDismiss: {
		input: z.object({ key: z.string() }).strict(),
		output: z.object({ ok: z.boolean() }),
	},
};
