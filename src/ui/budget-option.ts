// The decision card of a task the token budget stopped (ADR 0070): what it spent, and the raise option with the
// number it raises to.
import type { BriefOption } from "./decision-types.js";
import { formatTokens } from "./tokens.js";

export const RAISE_BUDGET = "raiseBudget";

const BUDGET = /^Token budget exceeded: (\d+) of (\d+)/;

export type BudgetStop = { used: number; limit: number };

// The used and allowed tokens of a budget stop's reason (src/usage budgetReason), else null.
export const budgetStop = (reason: string): BudgetStop | null => {
	const found = BUDGET.exec(reason);

	return found ? { used: Number(found[1]), limit: Number(found[2]) } : null;
};

// The number the raiseBudget block writes: raisedLimit of src/usage, which the browser bundle cannot import.
export const raisedTo = ({ used, limit }: BudgetStop) =>
	Math.ceil(Math.max(used, limit) * 1.5);

export const budgetHappened = ({ used, limit }: BudgetStop) =>
	`Задача потратила ${formatTokens(used)} токенов при бюджете ${formatTokens(limit)}; агент остановлен.`;

// The raise option with its number; any other option as it is.
export const withRaise = (
	option: BriefOption,
	stop: BudgetStop | null,
): BriefOption => {
	if (option.id !== RAISE_BUDGET || !stop) {
		return option;
	}

	const raised = formatTokens(raisedTo(stop));

	return {
		...option,
		label: `Поднять бюджет до ${raised} и продолжить`,
		consequence: `агент продолжит; потратит до ${raised} токенов`,
	};
};
