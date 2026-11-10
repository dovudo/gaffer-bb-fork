import type { Effect } from "gaffer";
import { readContract } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { AutoApprove, Delivery } from "../settings/index.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";
import { readSettings } from "./settings.js";
import { goTo } from "./shared.js";
import type { ApprovalGateParams } from "./types.js";

// Why the task may not skip the person, or null when it may. The review must be of the branch as it is now.
const refusal = async (
	ports: Ports,
	run: Run,
	evaluated: boolean,
): Promise<string | null> => {
	const { review, aiVerdict, repoPath, branch } = run.task.data;

	if (!review) {
		return "no check result";
	}

	if (review.verify.some((check) => !check.ok)) {
		return "checks are not green";
	}

	if (!aiVerdict || aiVerdict.sha !== review.reviewedSha) {
		return "AI review is not confirmed for this version of the branch";
	}

	if (!repoPath || !branch) {
		return "the task has no repository or branch";
	}

	// A task with a contract is judged by its evaluator first (ADR 0056): its last verdict must be `done`, for this very
	// commit. Without a contract the AI review is the only judge there is, as before.
	if (
		evaluated &&
		readContract(ports.store, run.task.data.taskId) &&
		run.task.data.judgedDone?.sha !== review.reviewedSha
	) {
		return "the evaluator has not passed this version of the branch";
	}

	const head = await run.step("branch head", (signal) =>
		ports.git.headOf(repoPath, branch, signal),
	);

	return head === review.reviewedSha
		? null
		: "the branch changed after the checks";
};

const approved = (verdict: "passed" | "skipped_docs") =>
	verdict === "passed"
		? "Auto-approved: checks are green, AI review passed; the final check is in the PR"
		: "Auto-approved: checks are green, AI review skipped (documentation only); the final check is in the PR";

// After the AI review: with autoApprove when-green and delivery pr, green checks plus a passed (or
// docs-only skipped) AI review go straight to `auto` with a comment; anything else waits for a person in
// `manual`. A local merge is never reached from here (ADR 0042). Steps: settings, [branch head, note].
export const approvalGateEffect = (
	ports: Ports,
	{ manual, auto, evaluated }: ApprovalGateParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const read = await readSettings(ports, run);

		if ("error" in read) {
			await say(
				ports,
				run,
				`Auto-approval skipped: settings could not be read (${read.error}); waiting for your approval`,
			);

			return goTo(manual);
		}

		const { autoApprove, delivery } = read.settings;

		if (autoApprove !== AutoApprove.WhenGreen || delivery !== Delivery.Pr) {
			return goTo(manual);
		}

		const why = await refusal(ports, run, evaluated);

		if (why !== null) {
			await say(
				ports,
				run,
				`Auto-approval skipped: ${why}; waiting for your approval`,
			);

			return goTo(manual);
		}

		const verdict = run.task.data.aiVerdict?.verdict ?? "passed";
		await say(ports, run, approved(verdict));

		return goTo(auto);
	},
});
