import { z } from "zod";

const digestTask = z.object({ key: z.string(), title: z.string() });

// «Сводка» as the panel reads it (ADR 0074, src/digest/).
export const digestView = z.object({
	since: z.number(),
	until: z.number(),
	done: z.array(digestTask),
	waiting: z.array(
		digestTask.extend({
			question: z.string(),
			recommended: z.string().nullable(),
			since: z.number(),
		}),
	),
	handled: z.object({
		outages: z.number(),
		conflicts: z.number(),
		briefs: z.number(),
		// Stops decided by the owner's rules and those rules' numbers (ADR 0077).
		rules: z.number(),
		ruleIds: z.array(z.number()),
	}),
	stuck: z.array(digestTask.extend({ lane: z.string(), since: z.number() })),
	tokens: z.array(z.object({ project: z.string(), tokens: z.number() })),
	goals: z.array(digestTask.extend({ tokens: z.number() })),
	// Backlog tasks the weekly review flagged in the period (ADR 0079).
	backlog: z.number(),
	tokensExact: z.boolean(),
});

export type DigestView = z.infer<typeof digestView>;
