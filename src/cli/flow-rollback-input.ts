import type { ApplyMode } from "../versions/index.js";
import { versionHint } from "./flow-hints.js";
import { flowVersionOf } from "./flow-input.js";
import { parseMode } from "./parse.js";

// The target and --base versions and the mode; `given` is the command's --project value.
export const rollbackInput = (
	version: string,
	options: { base: string; mode: string; project: string | undefined },
): { target: number | null; base: number | null; mode: ApplyMode } => {
	const hint = versionHint(options.project);

	return {
		target: flowVersionOf(version, "version", hint),
		base: flowVersionOf(options.base, "--base", hint),
		mode: parseMode(options.mode),
	};
};
