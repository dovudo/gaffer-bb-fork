import type { Brief } from "../briefer/index.js";
import type { Rule, RuleUse } from "../store/index.js";
import { hardAction, hardStop } from "../ui/index.js";
import { type RuleStop, Verdict } from "./types.js";

export type Decide = {
	brief: Brief;
	rule: Rule | undefined;
	stop: RuleStop;
	// The task's newest decision by a rule.
	last: RuleUse | undefined;
};

// Whether Gaffer may run the option the brief's rule picks (ADR 0077), in code and never by the model: the rule is
// on and the option one of the stage's; never an option or a stop on the hard list; never the same rule twice in
// a row on the same stop of the same task (it did not help the first time).
export const decide = ({ brief, rule, stop, last }: Decide): Verdict => {
	const applied = brief.appliedRule;
	const option = applied ? brief.options[applied.option] : undefined;
	const action = stop.actions.find((item) => item.effect === option?.action);

	if (!rule?.enabled || !action) {
		return Verdict.Off;
	}

	if (hardStop(stop) || hardAction(action)) {
		return Verdict.Hard;
	}

	const again =
		last?.ruleId === rule.id &&
		last.stage === stop.stage &&
		last.reason === stop.reason;

	return again ? Verdict.Loop : Verdict.Apply;
};
