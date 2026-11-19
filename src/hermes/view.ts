import { z } from "zod";
import { decision, followUp } from "./schema.js";

// A mirrored Hermes card as the task panel reads it (RPC hermesGet, ADR 0071): the card as the last review or
// action left it, the task's stage, whether the review still lists it, and why the last action was refused.
export const hermesCardView = z.object({
	sessionId: z.string(),
	profile: z.string(),
	source: z.string(),
	title: z.string(),
	statusLabel: z.string(),
	goal: z.string(),
	done: z.string(),
	remaining: z.string(),
	recommendation: z.string(),
	nextMessage: z.string(),
	decisions: z.array(decision),
	userActions: z.array(z.string()),
	verified: z.string().nullable(),
	followUp,
	snoozedUntil: z.number().nullable(),
	lastActivityAt: z.number().nullable(),
	stage: z.string(),
	missing: z.boolean(),
	error: z.string().nullable(),
});

export type HermesCardView = z.infer<typeof hermesCardView>;
