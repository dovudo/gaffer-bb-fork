import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { Delivery } from "../settings/index.js";
import { attempt } from "./merge-attempt.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import { readSettings } from "./settings.js";
import { goTo, needsHuman } from "./shared.js";
import type { MergeParams } from "./types.js";

export const mergeEffect = (
	ports: Ports,
	{ done, reverify, pr }: MergeParams,
): Effect<BoardData> => ({
	limit: 1,
	group: "main",
	run: async (run) => {
		const { repoPath, worktreePath, branch } = run.task.data;

		if (!repoPath || !worktreePath || !branch) {
			return needsHuman("task has no repo, worktree or branch to merge");
		}

		const read = await readSettings(ports, run);

		if ("error" in read) {
			return needsHuman(`merge: ${read.error}`);
		}

		const { settings } = read;

		if (settings.delivery === Delivery.Pr && !pr) {
			return needsHuman(
				"delivery pr: local merge is disabled and the flow has no pull request stage (merge.pr)",
			);
		}

		const review = run.task.data.review;
		const head = review
			? await run.step("branch head", (signal) =>
					ports.git.headOf(repoPath, branch, signal),
				)
			: null;

		if (review && head !== review.reviewedSha) {
			await say(ports, run, "branch changed since review; verifying again");

			return goTo(reverify);
		}

		if (settings.delivery === Delivery.Pr && pr) {
			return goTo(pr);
		}

		const paths = { repoPath, worktreePath, branch };

		for (let count = 1; count <= settings.pushAttempts; count++) {
			const result = await attempt(ports, run, paths, count, settings, done);

			if (result) {
				return result;
			}
		}

		return needsHuman(
			`${settings.base} kept moving; gave up after ${settings.pushAttempts} attempts`,
		);
	},
});
