import type { ZodError } from "zod";
import { settingFlags } from "./flags.js";
import { settingsSchema } from "./schema.js";

// `<path> <message>` of the first issue, as the CLI has always shown it.
export const issueText = (error: ZodError): string => {
	const issue = error.issues[0];

	if (!issue) {
		return "invalid input";
	}

	return `${issue.path.map(String).join(".")} ${issue.message}`.trim();
};

// The first issue as `<flag>[ <rest of path>]: <message>` when its path starts at a
// settings field, so messages name the `settings set` option, not the field; else null.
export const flagIssue = (error: ZodError) => {
	const issue = error.issues[0];
	const field = settingsSchema.keyof().safeParse(issue?.path[0]);

	if (!issue || !field.success) {
		return null;
	}

	const flag = settingFlags[field.data];
	const rest = issue.path.slice(1).map(String).join(".");

	return { flag, text: `${rest ? `${flag} ${rest}` : flag}: ${issue.message}` };
};
