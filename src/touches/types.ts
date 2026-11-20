import { z } from "zod";

// The planner's word for a task whose areas it cannot name; such a task is never held for its files.
export const UNKNOWN_TOUCHES = "unknown";

// The areas a planned task will change: a few path prefixes or globs (ADR 0078), or "unknown".
export const touches = z.union([
	z.literal(UNKNOWN_TOUCHES),
	z.array(z.string().trim().min(1).max(200)).min(1).max(12),
]);

export type Touches = z.infer<typeof touches>;
