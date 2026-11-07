import { z } from "zod";
import { DraftState } from "./draft-state.js";
import { identifier } from "./schemas.js";
import { flowPreviewOutput } from "./schemas-preview.js";

export const describeFlowInput = z
	.object({
		trackerId: identifier,
		description: z.string().trim().min(1).max(20000),
	})
	.strict();
export const describeFlowOutput = z
	.object({ threadId: z.string(), path: z.string() })
	.strict();

// threadId is not checked against the project (ADR 0027).
export const flowDraftInput = z
	.object({ trackerId: identifier, threadId: z.string().min(1) })
	.strict();

// `draft` is the reply's parsed JSON; `preview` is flowPreview of it.
export const flowDraftOutput = z.discriminatedUnion("state", [
	z.object({ state: z.literal(DraftState.Running), idle: z.boolean() }),
	z.object({
		state: z.literal(DraftState.Failed),
		reason: z.string(),
		retry: z.boolean(),
	}),
	z.object({
		state: z.literal(DraftState.Done),
		preview: flowPreviewOutput,
		draft: z.unknown(),
	}),
]);
