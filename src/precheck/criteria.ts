import {
	CheckKind,
	type Contract,
	type Criterion,
	CriterionStatus,
	isWant,
	mustsOf,
	wantsOf,
} from "../contract/index.js";

const ownerCheck = (item: Criterion) => item.check.kind === CheckKind.Owner;

const passed = (item: Criterion) => item.status === CriterionStatus.Passed;

const hasEvidence = (item: Criterion) => (item.evidence ?? "").trim() !== "";

// The musts the evaluator must have passed with evidence: every must but one only the owner can confirm.
export const unprovenMusts = (contract: Contract): string[] =>
	mustsOf(contract)
		.filter((item) => !ownerCheck(item) && !(passed(item) && hasEvidence(item)))
		.map((item) => item.id);

export const passedMusts = (contract: Contract): number =>
	mustsOf(contract).filter(passed).length;

// What the owner accepts with the result: musts only they can confirm, wants that are not met (ADR 0083).
export const contractCaveats = (contract: Contract): string[] => {
	const owner = contract.criteria
		.filter((item) => !isWant(item) && ownerCheck(item) && !passed(item))
		.map((item) => item.id);
	const wants = wantsOf(contract)
		.filter((item) => !passed(item))
		.map((item) => item.id);

	return [
		...(owner.length > 0 ? [`ждут вашей проверки: ${owner.join(", ")}`] : []),
		...(wants.length > 0
			? [`не выполнены желательные: ${wants.join(", ")}`]
			: []),
	];
};
