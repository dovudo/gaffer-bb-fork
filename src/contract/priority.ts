import { type Contract, type Criterion, Priority } from "./types.js";

// Shown after a want's text in every prompt and panel; a must carries no mark, so a contract without wants
// reads as it did before ADR 0062.
export const WANT_MARK = " (want)";

export const isWant = (item: Pick<Criterion, "priority">): boolean =>
	item.priority === Priority.Want;

export const mustsOf = (value: Contract): Criterion[] =>
	value.criteria.filter((item) => !isWant(item));

export const wantsOf = (value: Contract): Criterion[] =>
	value.criteria.filter(isWant);

export const hasWants = (value: Contract): boolean =>
	value.criteria.some(isWant);
