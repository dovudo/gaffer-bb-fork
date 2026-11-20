import { z } from "zod";
import { reviewersView } from "./schema-reviewers.js";

// The board's notice of a reviewer that is down, and its «Проверить снова» (ADR 0076).
export const reviewersContract = {
	reviewers: { input: z.object({}).strict(), output: reviewersView },
	reviewersProbe: { input: z.object({}).strict(), output: reviewersView },
};
