import { z } from "zod";
import { flowSpec } from "../spec/index.js";

export const identifier = z.string().trim().min(1).max(200);

export const trackerInput = z.object({ trackerId: identifier }).strict();
// `spec` is checked by applyChecks, so its issues come back as data.
export const flowPreviewInput = z
	.object({ trackerId: identifier, spec: z.unknown() })
	.strict();
export const setupApplyInput = z
	.object({
		trackerId: identifier,
		spec: z.unknown(),
		baseVersion: z.number().int().nullable(),
	})
	.strict();

export const refused = z.object({
	ok: z.literal(false),
	issues: z.array(z.string()),
});

// `version` is the latest stored version number, readable or not (null: none); `flowName` is the active
// spec's name, KANBAN_SPEC's with no version, null when the stored version is unreadable.
export const setupStateOutput = z.object({
	needsFlow: z.boolean(),
	implicitFlow: z.boolean(),
	configured: z.boolean(),
	version: z.number().int().nullable(),
	flowName: z.string().nullable(),
	describeBlocked: z.string().nullable(),
	templates: z.object({ kanban: flowSpec }),
});

export const setupApplyOutput = z.union([
	z.object({
		ok: z.literal(true),
		version: z.number().int(),
		warnings: z.array(z.string()),
	}),
	refused,
]);
