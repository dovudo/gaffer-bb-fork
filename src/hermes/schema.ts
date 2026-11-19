import { z } from "zod";
import { Bucket, FollowUpState, RunState } from "./types.js";

// The fields of `bb hermes review --json` Gaffer uses; others are ignored. Checked at the boundary, so a Hermes
// plugin that prints another shape is reported, not half-read.

const at = z.number().nullable();

export const decision = z.object({
	id: z.string().min(1),
	question: z.string(),
	options: z.array(z.string()),
	defaultIndex: z.number().int().min(0),
	selectedIndex: z.number().int().nullable(),
});

export const followUp = z.object({
	state: z.enum(FollowUpState),
	sentAt: at,
	finishedAt: at,
	reply: z.string().nullable(),
	replyClipped: z.boolean(),
	error: z.string().nullable(),
});

export const reviewItem = z.object({
	sessionId: z.string().min(1),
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
	lastActivityAt: at,
	bucket: z.enum(Bucket),
	followUp,
	dismissed: z.boolean(),
	resolved: z.boolean(),
	snoozedUntil: at,
});

export const review = z.object({
	schemaVersion: z.literal(1),
	generatedAt: z.number(),
	reviewId: z.string().nullable(),
	run: z.object({
		state: z.enum(RunState),
		finishedAt: at,
		error: z.string().nullable(),
	}),
	items: z.array(reviewItem),
});

// `review-send --confirm --json`: what became of the message right after it was sent.
export const sent = z.object({ confirmed: z.literal(true), followUp });
