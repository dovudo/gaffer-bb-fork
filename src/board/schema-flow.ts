import { z } from "zod";
import { LaneId } from "../ui/lane-table.js";

export const MAX_FLOW_DAYS = 90;
export const DEFAULT_FLOW_DAYS = 14;

// Lane stats of finished visits in the window; `wip` counts the cards in the lane now.
export const laneFlow = z.object({
	lane: z.enum(LaneId),
	wip: z.number().int(),
	avgMs: z.number().nullable(),
	p85Ms: z.number().nullable(),
	visits: z.number().int(),
});

// The lane that holds back the most work: `cards` wait there, `waitMs` long on average (ADR 0061).
export const bottleneck = z
	.object({
		lane: z.enum(LaneId),
		reason: z.string(),
		cards: z.number().int(),
		waitMs: z.number(),
	})
	.nullable();

export const flowStats = z.object({
	days: z.number().int(),
	lanes: z.array(laneFlow),
	// Tasks that reached done per day over the window.
	throughput: z.number(),
	projects: z.array(
		z.object({
			trackerId: z.string(),
			prefix: z.string(),
			throughput: z.number(),
			lanes: z.array(laneFlow),
		}),
	),
	bottleneck,
});

export const flowStatsInput = z
	.object({
		trackerId: z.string().trim().min(1).max(200),
		days: z.number().int().min(1).max(MAX_FLOW_DAYS).optional(),
	})
	.strict();

export type LaneFlow = z.infer<typeof laneFlow>;
export type Bottleneck = z.infer<typeof bottleneck>;
export type FlowStats = z.infer<typeof flowStats>;
