import { describe, expect, it } from "vitest";
import { ChecksState, GoalPhase, GoalPrAct, MergeMethod } from "../board/ui.js";
import { goalDecisionOf, OPEN_PR } from "./goal-decision.js";

const view = (phase: GoalPhase) => ({
	branch: "gaffer/tra-641-mail",
	ownerSet: false,
	phase,
	note: null,
	publishes: true,
	base: "main",
	mergeMethod: MergeMethod.Squash,
});
const pr = (fields: object = {}) => ({
	url: "https://github.com/acme/demo/pull/644",
	number: 644,
	state: "OPEN",
	draft: true,
	checks: ChecksState.Passing,
	failing: [],
	mergeable: "MERGEABLE",
	...fields,
});

describe("the merge decision of a goal", () => {
	it("is asked only in PR / merge", () => {
		expect(goalDecisionOf(view(GoalPhase.Building), pr(), "g")).toBeNull();
		expect(goalDecisionOf(view(GoalPhase.Review), null, "g")).toBeNull();
		expect(goalDecisionOf(undefined, pr(), "g")).toBeNull();
	});

	it("recommends merging green checks, with the project's method", () => {
		const card = goalDecisionOf(view(GoalPhase.Review), pr(), "TRA-641: Mail");

		expect(card?.question).toBe("Слить PR #644 в main?");
		expect(card?.options.map((option) => option.action)).toEqual([
			GoalPrAct.Merge,
			GoalPrAct.Ready,
			OPEN_PR,
		]);
		expect(card?.recommended).toBe(0);
		expect(card?.options[0]?.outcome).toContain("одним коммитом (squash)");
		expect(card?.now).toContain("черновик");
	});

	it("names failed checks and a conflict in «Сейчас» and recommends the fix task", () => {
		const card = goalDecisionOf(
			view(GoalPhase.Review),
			pr({
				checks: ChecksState.Failing,
				failing: ["Validate application"],
				mergeable: "CONFLICTING",
			}),
			"g",
		);

		expect(card?.now).toContain(
			"Проверки GitHub красные: Validate application.",
		);
		expect(card?.now).toContain("PR конфликтует с main.");
		expect(card?.options[card.recommended]?.action).toBe(GoalPrAct.Fix);
	});
});
