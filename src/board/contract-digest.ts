import { z } from "zod";
import { digestView } from "./schema-digest.js";

// «Сводка» (ADR 0074): what happened since the last push or the owner's last look, and the look itself.
export const digestContract = {
	digestGet: { input: z.object({}).strict(), output: digestView },
	// The owner closed the panel: the next one counts from now.
	digestSeen: {
		input: z.object({}).strict(),
		output: z.object({ ok: z.literal(true) }),
	},
};
