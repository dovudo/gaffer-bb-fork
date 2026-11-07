import { z } from "zod";
import { Tone } from "../flow/index.js";

export const EngineStateOutput = z.object({
	taskId: z.string(),
	coreTaskId: z.string().nullable(),
	stage: z.string().nullable(),
	effectName: z.string().nullable(),
	effectState: z.string().nullable(),
	lastError: z
		.object({ message: z.string(), effectName: z.string() })
		.nullable(),
	counter: z.number(),
	actions: z.array(
		z.object({ effect: z.string(), label: z.string(), tone: z.enum(Tone) }),
	),
	reason: z.string().nullable(),
	branch: z.string().nullable(),
	worktreePath: z.string().nullable(),
	attempts: z.number(),
	mergedSha: z.string().nullable(),
	review: z
		.object({
			reviewedSha: z.string(),
			commits: z.array(z.string()),
			diffStat: z.string(),
			verify: z.array(
				z.object({ name: z.string(), ok: z.boolean(), output: z.string() }),
			),
		})
		.nullable(),
});

export const EngineCallOutput = z.union([
	z.object({ ok: z.literal(true) }),
	z.object({ ok: z.literal(false), reason: z.string() }),
]);
