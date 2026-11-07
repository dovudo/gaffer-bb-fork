import type { PluginCliResult } from "@get-bb/plugin-sdk";
import { PluginCliError } from "@get-bb/plugin-sdk";
import { ZodError } from "zod";
import { flagIssue, issueText } from "../settings/index.js";
import { isInvalidSettings } from "../store/index.js";

export const fail = (message: string, code: string, hint?: string): never => {
	throw new PluginCliError(message, {
		code,
		...(hint === undefined ? {} : { hint }),
	});
};

export const messageOf = (error: unknown) => {
	if (error instanceof ZodError) {
		return issueText(error);
	}

	const message = error instanceof Error ? error.message : String(error);

	return message.includes("UNIQUE constraint failed")
		? `already exists (${message.replace("UNIQUE constraint failed: ", "")})`
		: message;
};

// Turns store and parse errors into the CLI error shape.
export const guarded = async (
	work: () => Promise<PluginCliResult>,
): Promise<PluginCliResult> => {
	try {
		return await work();
	} catch (error) {
		if (error instanceof PluginCliError) {
			throw error;
		}

		return fail(messageOf(error), "command_failed");
	}
};

// Runs a settings read or write. Invalid settings fail with code invalid_settings, and
// a field error names its `settings set` flag (`--worktree-root: must be an absolute
// path`); any other failure passes through to `guarded`.
export const settingsCall = <Value = unknown>(work: () => Value): Value => {
	try {
		return work();
	} catch (error) {
		if (error instanceof ZodError) {
			return fail(
				flagIssue(error)?.text ?? issueText(error),
				"invalid_settings",
			);
		}

		if (isInvalidSettings(error)) {
			return fail(messageOf(error), "invalid_settings");
		}

		throw error;
	}
};
