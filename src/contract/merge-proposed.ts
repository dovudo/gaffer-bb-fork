import { freshContract } from "./record.js";
import {
	type Contract,
	type Criterion,
	CriterionStatus,
	type Draft,
	MAX_CRITERIA,
} from "./types.js";

const same = (left: string, right: string) =>
	left.trim().toLowerCase() === right.trim().toLowerCase();

const nextId = (taken: ReadonlySet<string>, wanted: string) => {
	let number = taken.size + 1;
	let id = taken.has(wanted) ? `c${number}` : wanted;

	while (taken.has(id)) {
		number += 1;
		id = `c${number}`;
	}

	return id;
};

const union = <Item>(
	before: readonly Item[],
	added: readonly Item[],
	key: (item: Item) => string,
) => [
	...before,
	...added.filter((item) => !before.some((old) => same(key(old), key(item)))),
];

// A proposal's criteria merged into a task's contract (ADR 0063): what the contract has keeps its status and
// evidence, a proposed criterion that says the same is not added twice, and a new one starts pending. Goal,
// runbook and the lists are never replaced, only added to. Without a contract the proposal becomes one.
export const mergeProposed = (
	existing: Contract | undefined,
	proposed: Draft,
): Contract => {
	if (!existing) {
		return freshContract(proposed);
	}

	const taken = new Set(existing.criteria.map((item) => item.id));
	const added: Criterion[] = [];

	for (const item of proposed.criteria) {
		if (existing.criteria.some((old) => same(old.text, item.text))) {
			continue;
		}

		const id = nextId(taken, item.id);

		taken.add(id);
		added.push({
			...item,
			id,
			status: CriterionStatus.Pending,
			evidence: null,
		});
	}

	return {
		goal: existing.goal,
		criteria: [...existing.criteria, ...added].slice(0, MAX_CRITERIA),
		gates: union(
			existing.gates,
			proposed.gates,
			(gate) => `${gate.kind} ${gate.note}`,
		),
		assumptions: union(existing.assumptions, proposed.assumptions, String),
		outOfScope: union(existing.outOfScope, proposed.outOfScope, String),
		runbook: existing.runbook ?? proposed.runbook,
	};
};
