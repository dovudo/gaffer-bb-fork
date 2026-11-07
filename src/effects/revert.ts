import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { mainBlocker } from "./main-ready.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import type { RevertParams } from "./types.js";

// Merges recorded before mergedBranch existed all went to `main`, the only base then.
export const LEGACY_MERGE_BRANCH = "main";

// Stays in done with a note when the revert cannot run; the person can try again.
export const revertEffect = (
	ports: Ports,
	{ stage }: RevertParams,
): Effect<BoardData> => ({
	limit: 1,
	group: "main",
	run: async (run) => {
		const { repoPath, baseSha, mergedSha, mergedBranch } = run.task.data;

		if (!repoPath || !baseSha || !mergedSha) {
			await say(ports, run, "nothing to revert: no merge recorded");

			return {};
		}

		const blocked = await run.step("main ready", (signal) =>
			mainBlocker(ports, mergedBranch ?? LEGACY_MERGE_BRANCH, repoPath, signal),
		);

		if (blocked) {
			await say(ports, run, `${blocked}; revert skipped`);

			return {};
		}

		const result = await run.step("revert", (signal) =>
			ports.git.revertRange(repoPath, baseSha, mergedSha, signal),
		);

		if (!result.ok) {
			const files =
				result.conflicts.join(", ") || result.output.trim().slice(-300);

			await say(ports, run, `revert conflicted in: ${files}`);

			return {};
		}

		await say(ports, run, "reverted");

		return {
			data: (latest) => ({ ...latest, mergedSha: null, mergedBranch: null }),
			goto: stage,
		};
	},
});
