import { z } from "zod";
import { CoreState } from "../engine-health/types.js";

// The engine's and the project machines' health as the board's strip reads it (ADR 0076, src/engine-health/).
export const healthView = z.object({
	core: z.object({
		state: z.enum(CoreState),
		message: z.string().nullable(),
		attempt: z.number().nullable(),
		nextAt: z.number().nullable(),
	}),
	machines: z.array(
		z.object({
			machine: z.string(),
			machineName: z.string().nullable(),
			projects: z.array(z.string()),
			waiting: z.number(),
			since: z.number().nullable(),
			drops: z.number(),
			errors: z.array(z.object({ at: z.number(), text: z.string() })),
		}),
	),
});

export type HealthView = z.infer<typeof healthView>;
