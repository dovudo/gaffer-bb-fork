import { z } from "zod";
import { Priority } from "../store/index.js";
import { SyncSource } from "../sync/index.js";

// The Linear issue a task carries (ADR 0073): its state as last seen, and the link; absent for other tasks.
export const linearLink = z.object({
	identifier: z.string(),
	url: z.string(),
	stateName: z.string(),
	closed: z.boolean(),
});

const failure = z.object({ kind: z.string(), message: z.string() });

export const inboxView = z.object({
	items: z.array(
		z.object({
			source: z.enum(SyncSource),
			identifier: z.string(),
			url: z.string(),
			title: z.string(),
			description: z.string(),
			stateName: z.string(),
			stateType: z.string(),
			priority: z.enum(Priority),
			createdAt: z.number(),
			teamKey: z.string(),
			project: z.object({ id: z.string(), prefix: z.string() }).nullable(),
		}),
	),
	last: z
		.object({
			at: z.number(),
			counts: z
				.object({
					open: z.number(),
					created: z.number(),
					matched: z.number(),
					pending: z.number(),
					closed: z.number(),
				})
				.nullable(),
			failure: failure.nullable(),
		})
		.nullable(),
	running: z.boolean(),
	// Where a suggestion can go: open projects, not the Hermes one.
	projects: z.array(
		z.object({ id: z.string(), prefix: z.string(), name: z.string() }),
	),
});

export const decidedView = z.object({
	accepted: z.array(z.object({ identifier: z.string(), key: z.string() })),
	dismissed: z.array(z.string()),
	failed: z.array(z.object({ identifier: z.string(), message: z.string() })),
});

export type InboxData = z.infer<typeof inboxView>;
export type DecidedData = z.infer<typeof decidedView>;
