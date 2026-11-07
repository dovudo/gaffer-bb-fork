import { z } from "zod";

// A stage name; whether it exists is checked by the flow spec.
const stage = z.string().min(1);

export const gotoParams = z.strictObject({ stage });
export const stopThenParams = z.strictObject({ stage });
export const notifyParams = z.strictObject({
	body: z.string().min(1),
	stage: stage.optional(),
});
export const escalateParams = z.strictObject({ reason: z.string().min(1) });
export const claimParams = z.strictObject({ next: stage });
export const buildParams = z.strictObject({ finished: stage });
export const verifyParams = z.strictObject({ pass: stage, retry: stage });
export const approveParams = z.strictObject({ merge: stage, reverify: stage });
export const mergeParams = z.strictObject({ done: stage, reverify: stage });
export const reworkParams = z.strictObject({ stage });
export const rebuildParams = z.strictObject({ stage });
export const retryParams = z.strictObject({ stage });
export const investigateParams = z.strictObject({});
export const revertParams = z.strictObject({ stage });

// A custom effect (ADR 0033): a script in .gaffer/effects/<script>.mjs or a shell command.
export const customParams = z
	.strictObject({
		script: z
			.string()
			.regex(
				/^[a-z][a-z0-9-]*$/,
				"use a lowercase name of letters, digits and dashes that starts with a letter",
			)
			.optional(),
		command: z
			.string()
			.refine((text) => text.trim() !== "", "must not be blank")
			.refine(
				(text) => !/[^\P{Cc}\t\n]|[\p{Zl}\p{Zp}]/u.test(text),
				"must not contain control or line separator characters (only tab and newline)",
			)
			.refine(
				(text) => !/\p{Cf}/u.test(text),
				"must not contain invisible format characters (bidi or zero-width)",
			)
			.optional(),
		timeoutSeconds: z.number().int().min(1).max(3600).default(600),
		pass: stage,
		fail: stage.optional(),
	})
	.refine(
		(params) =>
			(params.script === undefined) !== (params.command === undefined),
		"set exactly one of script or command",
	);
