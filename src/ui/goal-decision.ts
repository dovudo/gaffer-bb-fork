import { GoalPrAct } from "../board/goal-act-kind.js";
import type { GoalBranchView } from "../board/goal-rows.js";
import type { PrView } from "../board/pr.js";
import { GoalPhase } from "../goals/types.js";
import type { OwnerBrief } from "./decision-owner.js";

// «Открыть на GitHub» runs nothing on the server: the card opens the link.
export const OPEN_PR = "open";

const METHOD: Record<string, string> = {
	merge: "merge-коммитом",
	squash: "одним коммитом (squash)",
	rebase: "rebase",
};

const nowText = (pr: NonNullable<PrView>, base: string) => {
	const parts = [
		`Все задачи цели слиты в ветку цели; PR #${pr.number} ${pr.draft ? "— черновик" : "готов"}.`,
		pr.checks === "failing"
			? `Проверки GitHub красные: ${(pr.failing ?? []).join(", ") || "есть упавшие"}.`
			: pr.checks === "pending"
				? "Проверки GitHub ещё идут."
				: pr.checks === "passing"
					? "Проверки GitHub зелёные."
					: null,
		pr.mergeable === "CONFLICTING" ? `PR конфликтует с ${base}.` : null,
	];

	return parts.filter((part) => part !== null).join(" ");
};

// The merge decision of a goal whose tasks are all done (ADR 0075), in the shape of the briefer's card so the
// same parts draw it; null for any other goal. Failed checks or a conflict make the fix task the recommendation.
export const goalDecisionOf = (
	view: GoalBranchView | undefined,
	pr: PrView | undefined,
	goalTitle: string,
): OwnerBrief | null => {
	if (!view || !pr || view.phase !== GoalPhase.Review) {
		return null;
	}

	const broken = pr.checks === "failing" || pr.mergeable === "CONFLICTING";
	const options = [
		{
			label: "Слить сейчас",
			outcome: `${pr.draft ? "PR выйдет из черновика и " : ""}сольётся в ${view.base} ${METHOD[view.mergeMethod] ?? view.mergeMethod}; цель закроется. Отменить нельзя.`,
			action: GoalPrAct.Merge,
			message: "",
		},
		{
			label: "Перевести в ready, солью сам на GitHub",
			outcome:
				"PR выйдет из черновика; Gaffer закроет цель, когда увидит его слитым.",
			action: GoalPrAct.Ready,
			message: "",
		},
		{
			label: "Открыть на GitHub",
			outcome: "Откроется страница PR; здесь ничего не изменится.",
			action: OPEN_PR,
			message: "",
		},
		...(broken
			? [
					{
						label: "Создать задачу-починку",
						outcome:
							"В цели появится задача с причиной; она начнётся сама и обновит PR, когда сольётся.",
						action: GoalPrAct.Fix,
						message: "",
					},
				]
			: []),
	];

	return {
		goal: goalTitle,
		now: nowText(pr, view.base),
		question: `Слить PR #${pr.number} в ${view.base}?`,
		options,
		recommended: broken ? 3 : 0,
		why: broken
			? "Пока проверки красные или есть конфликт, слияние сломает main."
			: "Все задачи готовы, проверки не мешают.",
		verified: "",
		details: `Ветка ${view.branch} → ${view.base}; ${pr.url}`,
		stale: false,
		staleReason: "",
		rule: null,
		appliedRule: null,
	};
};
