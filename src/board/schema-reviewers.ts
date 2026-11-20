import { z } from "zod";

// The reviewers recorded as down, as the board's notice reads them (ADR 0076, src/reviewer-health/).
export const reviewersView = z.object({
	down: z.array(
		z.object({
			provider: z.string(),
			model: z.string(),
			machine: z.string().nullable(),
			machineName: z.string().nullable(),
			error: z.string(),
			firstAt: z.number(),
			lastAt: z.number(),
			count: z.number(),
			place: z.object({ bbProjectId: z.string(), path: z.string() }).nullable(),
			pushed: z.object({ down: z.boolean(), day: z.boolean() }),
		}),
	),
});

export type ReviewersView = z.infer<typeof reviewersView>;
