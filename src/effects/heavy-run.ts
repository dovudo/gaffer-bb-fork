import { detachedRun, runName } from "../detached/index.js";
import type { ExecResult } from "../git/index.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

// As a local exec allows (src/git/exec.ts): 15 minutes. The output's tail stays well under the exec's 20 000
// characters, so the script's first line (its answer) is never cut off.
const TIMEOUT_MS = 15 * 60_000;
const MAX_BYTES = 16_000;

// A heavy shell command (a check, the install) in the task's worktree: detached on the machine and polled when the
// plugin setting allows (ADR 0089), else as one host call, as before.
export const runHeavy = async (
	ports: Ports,
	run: Run,
	step: string,
	command: string,
	cwd: string,
	signal?: AbortSignal,
): Promise<ExecResult> => {
	const { detached } = ports;

	if (!detached || !(await detached.on().catch(() => true))) {
		return ports.git.run(command, cwd, signal);
	}

	const { taskId } = run.task.data;
	const taskKey = ports.store.getTaskById(taskId)?.key ?? taskId;

	return detachedRun(
		ports.git.exec,
		{
			cwd,
			command,
			name: runName({ taskKey, step, command, visit: run.task.enteredAt }),
			timeoutMs: TIMEOUT_MS,
			maxBytes: MAX_BYTES,
		},
		detached,
		signal,
	);
};
