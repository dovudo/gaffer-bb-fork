import { describe, expect, it } from "vitest";
import { raisedLimit } from "../usage/index.js";
import { budgetStop, raisedTo } from "./budget-option.js";
import { decisionBrief } from "./decision-brief.js";
import { action, TP7 } from "./decision-fixtures.js";
import { AskKind, needsYouAsk } from "./needs-you-ask.js";

// OC-7, parked by the budget in a flow that offers raiseBudget.
const OC7 = {
	...TP7,
	reason: "Token budget exceeded: 11200410 of 8000000",
	actions: [action("raiseBudget", { target: "building" }), ...TP7.actions],
};

describe("the decision card of a budget stop", () => {
	it("offers to raise the budget to a named number and recommends it (OC-7)", () => {
		const brief = decisionBrief(OC7);

		expect(brief.question).toBe(
			"Задача израсходовала свой бюджет токенов. Поднять бюджет и продолжить?",
		);
		expect(brief.happened).toEqual([
			"Задача потратила 11.2M токенов при бюджете 8M; агент остановлен.",
		]);
		expect(brief.options[0]).toMatchObject({
			id: "raiseBudget",
			label: "Поднять бюджет до 16.8M и продолжить",
			consequence: "агент продолжит; потратит до 16.8M токенов",
		});
		expect(brief.recommendedId).toBe("raiseBudget");
		expect(brief.options.map((option) => option.id)).not.toContain("rebuild");
	});

	it("does not offer the raise for any other stop", () => {
		const brief = decisionBrief({ ...OC7, reason: "verify failed: x" });
		const ids = [...brief.options, ...brief.more].map((option) => option.id);

		expect(ids).not.toContain("raiseBudget");
	});

	it("is its own kind, not a stalled loop", () => {
		expect(
			needsYouAsk({
				reason: OC7.reason,
				actions: ["raiseBudget", "rebuild", "retry"],
				conflict: false,
			}),
		).toMatchObject({ kind: AskKind.Budget, primary: ["raiseBudget"] });
	});

	it("names the number the block writes", () => {
		const stop = budgetStop(OC7.reason);

		expect(stop).toEqual({ used: 11_200_410, limit: 8_000_000 });
		expect(stop && raisedTo(stop)).toBe(raisedLimit(11_200_410, 8_000_000));
	});
});
