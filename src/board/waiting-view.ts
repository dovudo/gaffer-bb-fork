import { z } from "zod";

// The wait a task is in (ADR 0053): when it ends, what the agent checks then, and how many waits it has had.
// Kept apart from waiting.ts so the app, which imports the schemas, does not pull in the engine.
export const waitingView = z
	.object({
		until: z.string(),
		waitFor: z.string().nullable(),
		count: z.number(),
	})
	.nullable();

export type WaitingView = z.infer<typeof waitingView>;
