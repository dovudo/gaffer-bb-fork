import { z } from "zod";
import { healthView } from "./schema-health.js";
import { reviewersView } from "./schema-reviewers.js";

// What is wrong around the tasks (ADR 0076): a reviewer that is down and its «Проверить снова», the engine and
// the project machines.
export const reviewersContract = {
	reviewers: { input: z.object({}).strict(), output: reviewersView },
	reviewersProbe: { input: z.object({}).strict(), output: reviewersView },
	// The engine and the project machines: the strip above the board (ADR 0076).
	health: { input: z.object({}).strict(), output: healthView },
};
