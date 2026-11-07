import type { Settings, VerifyCommand } from "../settings/index.js";
import { mainBlocker } from "./main-ready.js";
import type { Paths } from "./merge-attempt.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";

// Name of the first failing verify command, or null when all pass.
const verifyFailure = async (
	ports: Ports,
	verify: VerifyCommand[],
	cwd: string,
	signal: AbortSignal,
) => {
	for (const check of verify) {
		if (!(await ports.git.run(check.run, cwd, signal)).ok) {
			return check.name;
		}
	}

	return null;
};

// Rebase onto base, verify again, check main: the reason the merge cannot go on, or null.
export const prepare = async (
	ports: Ports,
	run: Run,
	paths: Paths,
	count: number,
	settings: Settings,
) => {
	const { repoPath, worktreePath } = paths;
	const rebase = await run.step(`rebase ${count}`, (signal) =>
		ports.git.rebaseOnto(worktreePath, settings.base, signal),
	);

	if (!rebase.ok) {
		const files =
			rebase.conflicts.join(", ") || rebase.output.trim().slice(-300);

		return `merge conflict in: ${files}`;
	}

	const failed = await run.step(`verify ${count}`, (signal) =>
		verifyFailure(ports, settings.verify, worktreePath, signal),
	);

	if (failed) {
		return `verify failed after rebase (${failed})`;
	}

	return run.step(`main ready ${count}`, (signal) =>
		mainBlocker(ports, settings.base, repoPath, signal),
	);
};
