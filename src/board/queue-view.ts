import { z } from "zod";

// Where a task waits in the queue of To start and why it has not started (ADR 0059); position is null for a
// task a person stopped, which has no place in line. Kept apart from queue.ts so the app, which imports the
// schemas, does not pull in the engine.
export const queueView = z
	.object({ position: z.number().int().min(1).nullable(), reason: z.string() })
	.nullable();

export type QueueView = z.infer<typeof queueView>;
