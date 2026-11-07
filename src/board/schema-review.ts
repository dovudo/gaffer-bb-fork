import { z } from "zod";

export const reviewRecord = z.object({
	taskKey: z.string(),
	reviewedSha: z.string(),
	attempt: z.number(),
	createdAt: z.number(),
	runId: z.string().nullable(),
	packet: z.object({
		branch: z.string(),
		diffStat: z.string(),
		files: z.array(
			z.object({
				path: z.string(),
				added: z.number(),
				removed: z.number(),
				url: z.string().optional(),
			}),
		),
		verify: z.array(
			z.object({ name: z.string(), ok: z.boolean(), detail: z.string() }),
		),
		commits: z.array(z.string()),
		findings: z.array(z.string()),
	}),
	report: z.object({
		state: z.enum(["ok", "empty", "run_failed", "unavailable"]),
		summary: z.string(),
		json: z.string().nullable(),
		error: z.string().nullable(),
	}),
});

export const reviewPacket = z.object({
	verify: z.array(
		z.object({
			name: z.string(),
			ok: z.boolean(),
			code: z.number().nullable(),
			summary: z.string(),
		}),
	),
	markdown: z.string(),
	sha: z.string(),
	at: z.string(),
});
