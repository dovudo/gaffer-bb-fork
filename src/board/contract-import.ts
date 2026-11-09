import { z } from "zod";
import { applyItem, proposalItem, triageItem } from "../import/index.js";

const days = z.number().int().min(1).max(365).optional();

const candidate = z.object({
	id: z.string(),
	title: z.string(),
	status: z.string(),
	bbProjectId: z.string(),
	bbProjectName: z.string(),
	column: z.string().nullable(),
	note: z.string().nullable(),
	updatedAt: z.number(),
	excerpt: z.string(),
	link: z.string(),
});

const scan = z.object({
	days: z.number(),
	scannedAt: z.number(),
	candidates: z.array(candidate),
	running: z.array(
		z.object({ id: z.string(), title: z.string(), bbProjectName: z.string() }),
	),
	skipped: z.record(z.string(), z.number()),
});

const stage = z
	.object({
		provider: z.string(),
		model: z.string(),
		threadId: z.string().nullable(),
		tokens: z.number().nullable(),
		given: z.number(),
	})
	.nullable();

const applied = z.object({
	created: z.array(z.object({ key: z.string(), threadId: z.string() })),
	skipped: z.array(z.object({ threadId: z.string(), reason: z.string() })),
});

const run = z
	.object({
		runId: z.string(),
		startedAt: z.number(),
		scan,
		analysis: z
			.object({
				phase: z.string(),
				error: z.string().nullable(),
				cheap: stage,
				strong: stage,
				triage: z.array(triageItem),
				dropped: z.number(),
				proposals: z.array(proposalItem),
			})
			.nullable(),
		applied: applied.nullable(),
		stale: z.boolean(),
	})
	.nullable();

// "Triage unfinished threads" (ADR 0041). Only importAnalyze spawns threads (the analysts); importStart starts tasks.
export const importContract = {
	importScan: { input: z.object({ days }).strict(), output: scan },
	importAnalyze: {
		input: z.object({ days }).strict(),
		output: z.object({ runId: z.string(), candidates: z.number() }),
	},
	importRun: { input: z.object({}).strict(), output: run },
	importApply: {
		input: z.object({ items: z.array(applyItem).min(1).max(50) }).strict(),
		output: applied,
	},
	importStart: {
		input: z
			.object({ keys: z.array(z.string().min(1)).min(1).max(20) })
			.strict(),
		output: z.object({
			started: z.array(z.string()),
			failed: z.array(z.object({ key: z.string(), error: z.string() })),
		}),
	},
};
