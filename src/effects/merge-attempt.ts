import type { Result } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { mergeDone } from "./merge-done.js";
import { prepare } from "./merge-prepare.js";
import { forwardTarget } from "./merge-target.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { needsHuman } from "./shared.js";
import type { TaskSettings } from "./types.js";

export type Paths = { repoPath: string; worktreePath: string; branch: string };

// One try: rebase, verify, fast-forward. Returns a result, or null when main moved under us.
export const attempt = async (
	ports: Ports,
	run: Run,
	paths: Paths,
	count: number,
	settings: TaskSettings,
	done: string,
): Promise<Result<BoardData> | null> => {
	const { git } = ports;
	const { repoPath, branch } = paths;
	const blocked = await prepare(ports, run, paths, count, settings);

	if (blocked) {
		return needsHuman(blocked);
	}

	const baseSha = await run.step(`base ${count}`, (signal) =>
		git.headOf(repoPath, settings.base, signal),
	);
	const forward = await run.step(`fast-forward ${count}`, (signal) =>
		forwardTarget(ports, settings, repoPath, branch, signal),
	);
	const mergedSha = await run.step(`main head ${count}`, (signal) =>
		git.headOf(repoPath, settings.base, signal),
	);

	if (forward.ok) {
		return mergeDone(ports, run, paths, settings, { baseSha, mergedSha }, done);
	}

	if (mergedSha === baseSha) {
		return needsHuman(
			`fast-forward failed: ${forward.output.trim().slice(-300)}`,
		);
	}

	return null;
};
