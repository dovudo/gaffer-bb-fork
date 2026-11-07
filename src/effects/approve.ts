import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import { goTo, needsHuman } from "./shared.js";
import type { ApproveParams } from "./types.js";

export const approveEffect = (
	ports: Ports,
	{ merge, reverify }: ApproveParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { repoPath, branch, review } = run.task.data;

		if (!repoPath || !branch) {
			return needsHuman("task has no repo or branch to merge");
		}

		const head = await run.step("branch head", (signal) =>
			ports.git.headOf(repoPath, branch, signal),
		);

		if (!review || head !== review.reviewedSha) {
			await say(ports, run, "branch changed since review; verifying again");

			return goTo(reverify);
		}

		return goTo(merge);
	},
});
