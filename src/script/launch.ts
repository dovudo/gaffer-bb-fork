import { cleanText } from "./clean.js";
import { AllowedEnv, type ScriptProgram } from "./types.js";
import type { ScriptHost } from "./types-child.js";

// `{ scriptPath }` runs as `<host.node> <scriptPath>`, a command as `bash -c <command>`.
export const launchOf = (
	host: ScriptHost,
	program: ScriptProgram,
): { file: string; args: string[] } =>
	"scriptPath" in program
		? { file: host.node, args: [program.scriptPath] }
		: { file: "bash", args: ["-c", program.command] };

// bb runs plugins in Electron started with ELECTRON_RUN_AS_NODE=1, and `host.node` is its executable. A script
// child needs the same flag, or it starts the desktop app instead of node, exits 0 and the script never runs
// (a custom effect then reports "passed" for a script that did not execute). Only a script child gets it.
export const runtimeEnv = (
	hostEnv: ScriptHost["env"],
	program: ScriptProgram,
): Record<string, string> => {
	const flag = hostEnv.ELECTRON_RUN_AS_NODE;

	return "scriptPath" in program && flag !== undefined
		? { ELECTRON_RUN_AS_NODE: flag }
		: {};
};

// The AllowedEnv values from the host env plus the request's env.
export const childEnv = (
	hostEnv: ScriptHost["env"],
	extra: Record<string, string>,
): Record<string, string> => {
	const env: Record<string, string> = {};

	for (const name of Object.values(AllowedEnv)) {
		const value = hostEnv[name];

		if (value !== undefined) {
			env[name] = value;
		}
	}

	return { ...env, ...extra };
};

export const startError = (
	file: string,
	env: Record<string, string>,
	error: unknown,
): string => {
	const message = error instanceof Error ? error.message : String(error);
	const path = file === "bash" ? ` (PATH=${env[AllowedEnv.Path] ?? ""})` : "";

	return cleanText(`could not start ${file}: ${message}${path}`);
};
