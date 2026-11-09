import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { AutoApprove, Delivery } from "../settings/index.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";
import { readSettings } from "./settings.js";
import { goTo } from "./shared.js";
import type { ApprovalGateParams } from "./types.js";

// Why the task may not skip the person, or null when it may. The review must be of the branch as it is now.
const refusal = async (ports: Ports, run: Run): Promise<string | null> => {
	const { review, aiVerdict, repoPath, branch } = run.task.data;

	if (!review) {
		return "нет результата проверок";
	}

	if (review.verify.some((check) => !check.ok)) {
		return "проверки не зелёные";
	}

	if (!aiVerdict || aiVerdict.sha !== review.reviewedSha) {
		return "AI-ревью не подтверждено для этой версии ветки";
	}

	if (!repoPath || !branch) {
		return "у задачи нет репозитория или ветки";
	}

	const head = await run.step("branch head", (signal) =>
		ports.git.headOf(repoPath, branch, signal),
	);

	return head === review.reviewedSha ? null : "ветка изменилась после проверок";
};

const approved = (verdict: "passed" | "skipped_docs") =>
	verdict === "passed"
		? "Автоодобрено: проверки зелёные, AI-ревью пройдено; финальная проверка — в PR"
		: "Автоодобрено: проверки зелёные, AI-ревью пропущено (только документация); финальная проверка — в PR";

// After the AI review: with autoApprove when-green and delivery pr, green checks plus a passed (or
// docs-only skipped) AI review go straight to `auto` with a comment; anything else waits for a person in
// `manual`. A local merge is never reached from here (ADR 0042). Steps: settings, [branch head, note].
export const approvalGateEffect = (
	ports: Ports,
	{ manual, auto }: ApprovalGateParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const read = await readSettings(ports, run);

		if ("error" in read) {
			await say(
				ports,
				run,
				`Автоодобрение пропущено: настройки не прочитаны (${read.error}); ждёт вашего одобрения`,
			);

			return goTo(manual);
		}

		const { autoApprove, delivery } = read.settings;

		if (autoApprove !== AutoApprove.WhenGreen || delivery !== Delivery.Pr) {
			return goTo(manual);
		}

		const why = await refusal(ports, run);

		if (why !== null) {
			await say(
				ports,
				run,
				`Автоодобрение пропущено: ${why}; ждёт вашего одобрения`,
			);

			return goTo(manual);
		}

		const verdict = run.task.data.aiVerdict?.verdict ?? "passed";
		await say(ports, run, approved(verdict));

		return goTo(auto);
	},
});
