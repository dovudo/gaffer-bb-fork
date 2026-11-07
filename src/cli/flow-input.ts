import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { fail } from "./errors.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";

// Unvalidated JSON: applyChecks parses it.
export const specFileOf = async (
	deps: CliDeps,
	ctx: PluginCliContext,
	file: string,
): Promise<unknown> => {
	const text = await textOf(deps, ctx, undefined, file);

	if (text === undefined) {
		return fail(`could not read ${file}`, "file_unreadable");
	}

	try {
		return JSON.parse(text);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);

		return fail(`${file} is not valid JSON: ${message}`, "invalid_json");
	}
};

export const issuesFail = (
	issues: string[],
	code: string,
	hint: string,
): never => fail(issues.join("\n"), code, hint);

// `builtin` is null; otherwise a positive safe integer, the per-project version.
export const flowVersionOf = (
	input: string,
	name: string,
	hint: string,
): number | null => {
	if (input === "builtin") {
		return null;
	}

	const version = Number(input);

	return /^\d+$/u.test(input) && Number.isSafeInteger(version) && version > 0
		? version
		: fail(`${name} ${input}: not a version`, "invalid_value", hint);
};
