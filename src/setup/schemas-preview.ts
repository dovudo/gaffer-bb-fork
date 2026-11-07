import { z } from "zod";
import { DragRule, flowSpec } from "../spec/index.js";
import { refused } from "./schemas.js";

// A column as the spec alone resolves it (spec.columns + columnRules).
export const previewColumn = z.object({
	stage: z.string(),
	title: z.string(),
	icon: z.string(),
	drag: z.enum(DragRule),
	drop: z.boolean(),
});

// `baseVersion` is store.latestFlowVersion's number (null: none), readable or not; `base` is baseOf it.
// `currentIssue` is set when that version is unreadable. `same` = baseVersion !== null, currentIssue null
// and canonicalJson of the active spec equal to that of `spec` (ADR 0026).
export const flowPreviewOutput = z.union([
	z.object({
		ok: z.literal(true),
		spec: flowSpec,
		warnings: z.array(z.string()),
		columns: z.array(previewColumn),
		changes: z.array(z.string()),
		baseVersion: z.number().int().nullable(),
		base: z.string(),
		same: z.boolean(),
		openTasks: z.number().int(),
		currentIssue: z.string().nullable(),
	}),
	refused,
]);
