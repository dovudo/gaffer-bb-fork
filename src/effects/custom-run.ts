import path from "node:path";
import {
	type ScriptProgram,
	type ScriptResult,
	TAIL_BYTES,
} from "../script/index.js";
import { customEnv } from "./custom-env.js";
import { customSubject, programOf } from "./custom-subject.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import type { CustomParams, CwdFound } from "./types.js";

const notStarted = (error: string): ScriptResult => ({ started: false, error });

// The durable `custom: <subject>` step: checks the cwd, then the script file, then runs it.
export const runCustom = (
	ports: Ports,
	run: Run,
	params: CustomParams,
	found: CwdFound,
): Promise<ScriptResult> =>
	run.step(`custom: ${customSubject(params)}`, async (signal, stepKey) => {
		const { scripts } = ports;
		const program = programOf(params);
		const start = (launch: ScriptProgram) =>
			scripts.run(
				{
					program: launch,
					cwd: found.cwd,
					env: customEnv(run.task.data.taskId, found, params, stepKey),
					timeoutMs: params.timeoutSeconds * 1000,
					maxBytes: TAIL_BYTES,
				},
				signal,
			);

		if (!(await scripts.exists(found.cwd))) {
			return notStarted(`working directory ${found.cwd} does not exist`);
		}

		if ("command" in program) {
			return start(program);
		}

		const file = `.gaffer/effects/${program.script}.mjs`;
		const scriptPath = path.join(found.root, file);

		if (!(await scripts.exists(scriptPath))) {
			return notStarted(`script ${file} not found in ${found.root}`);
		}

		return start({ scriptPath });
	});
