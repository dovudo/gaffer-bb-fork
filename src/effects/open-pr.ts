import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { preflight, pushBranch } from "../pr/index.js";
import { Delivery } from "../settings/index.js";
import { describePr } from "./open-pr-describe.js";
import { type Published, publish } from "./open-pr-publish.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";
import { readSettings } from "./settings.js";
import { needsHuman } from "./shared.js";
import type { OpenPrParams } from "./types.js";

// A visible failure: said in the task's comments and parked with the reason in its rail.
const failed = async (ports: Ports, run: Run, reason: string) => {
	await say(ports, run, reason);

	return needsHuman(reason);
};

const wording = ({ pr, created, reopened }: Published) => {
	if (!created) {
		return `PR #${pr.number} is already open, the branch is updated`;
	}

	return reopened
		? `PR #${pr.number} reopened (the previous one was closed)`
		: `PR #${pr.number} opened`;
};

// Pushes the task's branch and opens its pull request (ADR 0042). Steps: settings, pr: preflight,
// pr: push, pr: open, note. Every git and gh call goes through the git port, so a project on another
// machine is served there. A replay reuses finished steps; `pr: open` finds before it creates.
export const openPrEffect = (
	ports: Ports,
	{ open, reviewAuthor }: OpenPrParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { repoPath, worktreePath, branch } = run.task.data;

		if (!repoPath || !branch) {
			return needsHuman(
				"the task has no repository or branch for a pull request",
			);
		}

		const read = await readSettings(ports, run);

		if ("error" in read) {
			return failed(ports, run, `pull request: ${read.error}`);
		}

		const { settings } = read;

		if (settings.delivery !== Delivery.Pr) {
			return failed(
				ports,
				run,
				"delivery is set to merge: enable pull request (settings set --delivery pr)",
			);
		}

		const text = describePr(ports, run.task.data, reviewAuthor);

		if (!text) {
			return failed(ports, run, "pull request: task not found in the store");
		}

		const cwd = worktreePath ?? repoPath;
		const { remote, base } = settings;
		const ready = await run.step("pr: preflight", (signal) =>
			preflight(ports.git, cwd, remote, branch, signal),
		);

		if ("error" in ready) {
			return failed(ports, run, ready.error);
		}

		const pushed = await run.step("pr: push", (signal) =>
			pushBranch(ports.git, cwd, remote, branch, signal),
		);

		if ("error" in pushed) {
			return failed(ports, run, pushed.error);
		}

		const input = { cwd, base, branch, ...text };
		const opened = await run.step("pr: open", (signal) =>
			publish(ports, input, signal),
		);

		if ("error" in opened) {
			return failed(ports, run, opened.error);
		}

		const { pr } = opened;

		await say(ports, run, `${wording(opened)}: ${pr.url}`);

		return {
			data: (latest) => ({
				...latest,
				prUrl: pr.url,
				prNumber: pr.number,
				prState: pr.state,
				reason: null,
			}),
			goto: open,
		};
	},
});
