import { z } from "zod";

const tokens = z.object({
	input: z.number().nullable(),
	output: z.number().nullable(),
	cacheRead: z.number().nullable(),
	cacheWrite: z.number().nullable(),
});

const bucket = z.object({
	tokens,
	wallMs: z.number().nullable(),
	calls: z.number(),
	unknownCalls: z.number(),
	costUsd: z.number().nullable(),
});

export const taskSteps = z.array(
	z.object({
		phase: z.string(),
		provider: z.string(),
		model: z.string().nullable(),
		acceptsExtras: z.boolean(),
		skills: z.array(z.string()),
	}),
);

export const taskUsage = z.object({
	totals: tokens,
	byModel: z.array(
		bucket.extend({
			provider: z.string().nullable(),
			model: z.string().nullable(),
		}),
	),
	byPhase: z.array(bucket.extend({ phase: z.string().nullable() })),
	byAttempt: z.array(bucket.extend({ attempt: z.number().nullable() })),
	wallMs: z.number().nullable(),
	costUsd: z.number().nullable(),
	costEstimated: z.literal(true),
	unknownCalls: z.number(),
	partial: z.boolean(),
	missingThreads: z.number().optional(),
});

export const poolState = z.object({
	paused: z.boolean(),
	shuttingDown: z.boolean(),
	running: z.number(),
	max: z.number(),
});

export const configView = z.object({
	effective: z.unknown(),
	file: z.unknown(),
	override: z.record(z.string(), z.unknown()),
	sources: z.record(z.string(), z.enum(["file", "override", "default"])),
	error: z.string().nullable(),
	base: z.string().nullable(),
});

export const configResult = z.object({
	ok: z.boolean(),
	issues: z
		.array(z.object({ path: z.array(z.string()), message: z.string() }))
		.optional(),
});

export const trackerRecord = z.object({
	prefix: z.string(),
	name: z.string(),
	projectId: z.string(),
	nextNumber: z.number(),
	importedFrom: z.string().nullable(),
	createdAt: z.number(),
});

export type TaskSteps = z.infer<typeof taskSteps>;
export type TaskUsage = z.infer<typeof taskUsage>;
export type PoolState = z.infer<typeof poolState>;
export type ConfigView = z.infer<typeof configView>;
export type ConfigResult = z.infer<typeof configResult>;
export type TrackerRecord = z.infer<typeof trackerRecord>;
