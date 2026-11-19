import { z } from "zod";
import { brief } from "../briefer/schema.js";
import { BriefState } from "../store/brief-state.js";

// The owner brief of the task's current stop (ADR 0069): being made, ready or given up; `since` is when the
// task started waiting. `brief` is set only when it is ready.
export const briefView = z.object({
	state: z.enum(BriefState),
	since: z.number().nullable(),
	brief: brief.nullable(),
});

export type BriefView = z.infer<typeof briefView>;
