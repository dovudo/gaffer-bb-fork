import { type Contract, CriterionStatus, mustsOf } from "../contract/index.js";

// The stall rule looks at the musts only (ADR 0062): a want never counts as progress or as a standstill.
export const passedIds = (value: Contract): string[] =>
	mustsOf(value)
		.filter((item) => item.status === CriterionStatus.Passed)
		.map((item) => item.id);

export const openIds = (value: Contract): string[] =>
	mustsOf(value)
		.filter((item) => item.status !== CriterionStatus.Passed)
		.map((item) => item.id);

const sameSet = (left: string[], right: string[]) =>
	left.length === right.length && left.every((id) => right.includes(id));

// A round moved nothing when it passed no more criteria than before and left the same criteria open
// (ADR 0052): the evaluator's own judgement of the round, from the contract before and after it.
export const movedNothing = (before: Contract, after: Contract): boolean =>
	passedIds(after).length <= passedIds(before).length &&
	sameSet(openIds(before), openIds(after));
