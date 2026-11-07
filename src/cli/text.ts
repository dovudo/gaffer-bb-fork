import { resolve } from "node:path";
import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { fail } from "./errors.js";
import type { CliDeps } from "./types.js";

// Inline text, or the contents of a file on the invoking machine.
export const textOf = async (
	deps: CliDeps,
	ctx: PluginCliContext,
	inline: string | undefined,
	file: string | undefined,
): Promise<string | undefined> => {
	if (file === undefined) {
		return inline;
	}

	try {
		return await deps.readFile(resolve(ctx.cwd ?? ".", file), ctx.threadId);
	} catch (error) {
		return fail(
			`could not read ${file}: ${error instanceof Error ? error.message : String(error)}`,
			"file_unreadable",
		);
	}
};
