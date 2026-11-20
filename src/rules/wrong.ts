import { CommentKind, type Rule, type Store } from "../store/index.js";
import { ruleNumber } from "../ui/index.js";
import { cleanRuleText } from "./manage.js";
import { MAX_WRONG } from "./types.js";
import { WrongChoice } from "./wrong-choice.js";

export type WrongStore = Pick<
	Store,
	| "getRuleUse"
	| "getRule"
	| "markRuleUseWrong"
	| "editRule"
	| "setRuleEnabled"
	| "addComment"
>;

export type Wronged = {
	rule: Rule;
	// The rule was turned off now because it was wrong MAX_WRONG times; said once, here and on the task.
	autoDisabled: boolean;
};

// «Это было неверно»: counts the mark once per decision, narrows or turns the rule off as asked, and turns off a
// rule that was wrong MAX_WRONG times, saying so once in a system comment on the task.
export const markWrong = (
	store: WrongStore,
	input: { useId: number; choice: WrongChoice; text?: string | undefined },
	now: number,
): Wronged => {
	const use = store.getRuleUse(input.useId);
	const rule = use && store.getRule(use.ruleId);

	if (!use || !rule) {
		throw new Error("Gaffer: это решение или его правило уже удалено");
	}

	store.markRuleUseWrong(use.id, now);

	if (input.choice === WrongChoice.Narrow) {
		store.editRule(rule.id, cleanRuleText(input.text ?? ""), now);
	}

	if (input.choice === WrongChoice.Disable) {
		store.setRuleEnabled(rule.id, false, now);
	}

	const after = store.getRule(rule.id) ?? rule;
	const autoDisabled = after.enabled && after.wrong >= MAX_WRONG;

	if (autoDisabled) {
		store.setRuleEnabled(rule.id, false, now);
		store.addComment({
			taskId: use.taskId,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: правило ${ruleNumber(rule.id)} отключено: оно ошиблось ${after.wrong} раза.`,
		});
	}

	return { rule: store.getRule(rule.id) ?? after, autoDisabled };
};
