import { createHash } from "node:crypto";
import type { CustomParams } from "./types.js";

export const sha256 = (text: string) =>
	createHash("sha256").update(text).digest("hex");

// The script or the command of valid params; the schema allows exactly one.
export const programOf = (
	params: CustomParams,
): { script: string } | { command: string } =>
	params.script !== undefined
		? { script: params.script }
		: { command: params.command ?? "" };

// `script <name>` or `command <first 12 hex of sha256(command)>`: in step names and notes.
export const customSubject = (params: CustomParams): string => {
	const program = programOf(params);

	return "script" in program
		? `script ${program.script}`
		: `command ${sha256(program.command).slice(0, 12)}`;
};
