import { ZodError } from "zod";
import { isInvalidSettings } from "../store/index.js";
import type { SettingsIssue } from "./types-rpc.js";

// updateSettings' errors (an unknown project throws before it): a ZodError gives one issue per zod issue,
// field = path joined with `.`; isInvalidSettings (an invalid row) one `""` issue; anything else is rethrown.
export const settingsIssues = (error: unknown): SettingsIssue[] => {
	if (error instanceof ZodError) {
		return error.issues.map((issue) => ({
			field: issue.path.map(String).join("."),
			message: issue.message,
		}));
	}

	if (isInvalidSettings(error) && error instanceof Error) {
		return [{ field: "", message: error.message }];
	}

	throw error;
};
