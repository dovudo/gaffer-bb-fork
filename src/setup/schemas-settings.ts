import { z } from "zod";
import { settingsSchema } from "../settings/index.js";
import { identifier } from "./schemas.js";

// `field` is the zod path joined with `.`, or "" for the whole row. The view matches an issue to a form
// field by the path's first segment and shows "" and unmatched issues at the top (ADR 0028).
export const settingsIssue = z.object({
	field: z.string(),
	message: z.string(),
});

// An invalid row gives `settings` null and `issue` set.
export const projectSettingsOutput = z.object({
	configured: z.boolean(),
	settings: settingsSchema.nullable(),
	issue: settingsIssue.nullable(),
	presetNames: z.array(z.string()),
	// The project's prefix and the bb project it is linked to (read-only here; ADR 0049).
	prefix: z.string(),
	bbProjectId: z.string().nullable(),
});

// `patch` holds only the changed fields; store.updateSettings validates it.
export const saveSettingsInput = z
	.object({
		trackerId: identifier,
		patch: z.unknown(),
		reset: z.boolean().optional(),
	})
	.strict();

export const saveSettingsOutput = z.union([
	z.object({ ok: z.literal(true), settings: settingsSchema }),
	z.object({ ok: z.literal(false), issues: z.array(settingsIssue) }),
]);
