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
