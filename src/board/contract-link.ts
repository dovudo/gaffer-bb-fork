import { z } from "zod";
import { identifier } from "./inputs.js";

// Re-points a project at another bb project (ADR 0049); `tracker` is the project id or its prefix.
export const linkContract = {
	projectLink: {
		input: z.object({ tracker: identifier, bbProjectId: identifier }).strict(),
		output: z.object({
			bbProjectId: z.string(),
			changed: z.boolean(),
			warning: z.string().nullable(),
		}),
	},
};
