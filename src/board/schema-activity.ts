import { z } from "zod";

export const activityEvent = z.object({
	taskKey: z.string(),
	title: z.string(),
	at: z.number(),
	event: z.string(),
	actor: z.enum(["you", "agent", "gaffer"]),
	text: z.string(),
});

export const attention = z.object({
	needsHuman: z.number(),
	review: z.number(),
	// Tasks whose pull request waits for a check (stage pr_open).
	prOpen: z.number(),
	// Goals whose plan waits for a person's verdict (stage plan_review, ADR 0046).
	planReview: z.number(),
});

export type ActivityEvent = z.infer<typeof activityEvent>;
