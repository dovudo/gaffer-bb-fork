import { type ContractStore, readContract, writeContract } from "./record.js";
import { evaluation } from "./schema.js";
import { type Contract, CriterionStatus } from "./types.js";

export type Applied =
	| { ok: true; contract: Contract }
	| { ok: false; errors: string[] };

// The only way a status or evidence changes (ADR 0050). It is called by the evaluator's code (phase 3) and
// by nothing the builder or the owner can reach: src/contract/boundary.test.ts keeps src/board and src/cli
// from importing it. Every problem is returned; nothing is applied unless there is none.
export const applyEvaluation = (
	current: Contract,
	results: unknown,
): Applied => {
	const parsed = evaluation.array().safeParse(results);

	if (!parsed.success) {
		return {
			ok: false,
			errors: parsed.error.issues.map(
				(issue) => `${issue.path.join(".") || "results"}: ${issue.message}`,
			),
		};
	}

	const known = new Set(current.criteria.map((item) => item.id));
	const seen = new Set<string>();
	const errors: string[] = [];

	for (const result of parsed.data) {
		if (!known.has(result.id)) {
			errors.push(`${result.id}: there is no such criterion`);
		}

		if (seen.has(result.id)) {
			errors.push(`${result.id}: judged more than once`);
		}

		seen.add(result.id);

		if (result.status !== CriterionStatus.Pending && !result.evidence?.trim()) {
			errors.push(`${result.id}: ${result.status} needs evidence`);
		}
	}

	if (errors.length > 0) {
		return { ok: false, errors };
	}

	const byId = new Map(parsed.data.map((item) => [item.id, item]));

	return {
		ok: true,
		contract: {
			...current,
			criteria: current.criteria.map((item) => {
				const result = byId.get(item.id);

				return result
					? { ...item, status: result.status, evidence: result.evidence }
					: item;
			}),
		},
	};
};

// Reads, applies and stores the evaluator's results. A task without a contract has nothing to record.
export const recordEvaluation = (
	store: ContractStore,
	taskId: string,
	results: unknown,
): Applied => {
	const current = readContract(store, taskId);

	if (!current) {
		return { ok: false, errors: ["the task has no contract"] };
	}

	const applied = applyEvaluation(current, results);

	if (applied.ok) {
		writeContract(store, taskId, applied.contract, false);
	}

	return applied;
};
