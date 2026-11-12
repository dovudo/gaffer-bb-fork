import { type Contract, type Draft, MAX_CRITERIA } from "./types.js";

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

// A proposal's criteria merged into a task's contract as an owner's draft (ADR 0063): saved with saveDraft, which
// keeps the status and evidence of every criterion whose words did not change, so what the contract has stays
// as the evaluator left it and a new criterion starts pending. A proposed criterion that says the same as one
// the contract has is not added twice. Goal, runbook and the lists are never replaced, only added to.
export const mergeProposed = (
	existing: Contract | undefined,
	proposed: Draft,
): Draft => {
	if (!existing) {
		return proposed;
	}

	const own: Draft["criteria"] = existing.criteria.map((item) => ({
		id: item.id,
		text: item.text,
		check: item.check,
		priority: item.priority,
	}));
	const taken = new Set(own.map((item) => item.id));
	const added: Draft["criteria"] = [];

	for (const item of proposed.criteria) {
		if (own.some((old) => same(old.text, item.text))) {
			continue;
		}

		const id = nextId(taken, item.id);

		taken.add(id);
		added.push({ ...item, id });
	}

	return {
		goal: existing.goal,
		criteria: [...own, ...added].slice(0, MAX_CRITERIA),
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
