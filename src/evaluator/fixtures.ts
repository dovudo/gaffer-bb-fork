import { contractOf } from "../contract/fixtures.js";
import {
	CheckKind,
	type Contract,
	CriterionStatus,
	Priority,
} from "../contract/index.js";
import { Drift, Outcome } from "./types.js";

export const NOW = Date.parse("2026-03-10T12:00:00Z");

// The contract of the contract module's fixture, with c1 and c2 and the statuses given.
export const withStatus = (
	first: CriterionStatus,
	second: CriterionStatus,
): Contract => {
	const base = contractOf();

	return {
		...base,
		criteria: base.criteria.map((item, index) => ({
			...item,
			status: index === 0 ? first : second,
			evidence: "seen",
		})),
	};
};

// A third criterion only the owner can confirm.
export const withOwnerCriterion = (value: Contract): Contract => ({
	...value,
	criteria: [
		...value.criteria,
		{
			id: "c3",
			text: "The owner confirms the wording",
			check: { kind: CheckKind.Owner, how: "ask the owner" },
			priority: Priority.Must,
			status: CriterionStatus.Pending,
			evidence: null,
		},
	],
});

type Status = "passed" | "failed" | "pending";

// An evaluator report; tests change what they test.
export const reportOf = (
	statuses: [Status, Status] = ["passed", "passed"],
	over: Record<string, unknown> = {},
) => ({
	criteria: statuses.map((status, index) => ({
		id: `c${index + 1}`,
		status,
		evidence: status === "pending" ? null : `evidence of c${index + 1}`,
	})),
	verdict: Outcome.Done,
	drift: Drift.None,
	...over,
});
