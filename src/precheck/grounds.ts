import {
	CheckKind,
	type Contract,
	type Criterion,
	CriterionStatus,
	isWant,
	mustsOf,
} from "../contract/index.js";

// How the evaluator showed a passed must, by the criterion's own check (ADR 0084).
const SHOWN: Readonly<Record<CheckKind, string | null>> = {
	[CheckKind.Command]: "прогон команды",
	[CheckKind.Inspect]: "осмотр",
	[CheckKind.Owner]: null,
};

const passed = (item: Criterion) => item.status === CriterionStatus.Passed;

// «прогон команды: c1, c2», «осмотр: c3»: what was actually shown for the passed musts, by kind.
export const shownOf = (contract: Contract): string[] =>
	Object.values(CheckKind).flatMap((kind) => {
		const label = SHOWN[kind];
		const ids = mustsOf(contract)
			.filter((item) => passed(item) && item.check.kind === kind)
			.map((item) => item.id);

		return label && ids.length > 0 ? [`${label}: ${ids.join(", ")}`] : [];
	});

// The steps of a report without `howToCheck`: the criteria the owner confirms, then the ones still pending.
export const fallbackSteps = (
	contract: Contract,
): { step: string; expected: string }[] =>
	contract.criteria
		.filter(
			(item) =>
				!passed(item) && (item.check.kind === CheckKind.Owner || !isWant(item)),
		)
		.map((item) => ({ step: item.text, expected: item.check.how }));
