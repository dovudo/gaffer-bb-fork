import { access } from "node:fs/promises";
import { realHost } from "../script/real.js";
import { runWith } from "../script/run.js";
import type { ScriptProgram, ScriptResult } from "../script/types.js";
import type { ScriptHost } from "../script/types-child.js";
import { shellWords } from "./quote.js";
import type { HostProgram, HostRunInput } from "./schemas.js";

// A program without a shell runs as `bash -c "exec 'file' 'arg' ..."`, so the host has one runner.
export const scriptProgramOf = (program: HostProgram): ScriptProgram =>
	"file" in program
		? { command: shellWords(program.file, program.args) }
		: program;

// The host side of `run`: the same child-process runner as local custom effects (ADR 0034).
export const hostRun = (
	input: HostRunInput,
	signal: AbortSignal,
	host: ScriptHost = realHost,
): Promise<ScriptResult> =>
	runWith(
		host,
		{
			program: scriptProgramOf(input.program),
			cwd: input.cwd,
			env: input.env,
			timeoutMs: input.timeoutMs,
			maxBytes: input.maxBytes,
		},
		signal,
	);

export const hostExists = (path: string) =>
	access(path).then(
		() => true,
		() => false,
	);
