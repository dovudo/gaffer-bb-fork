import {
	type ContractStore,
	freshContract,
	readContract,
	writeContract,
} from "./record.js";
import type { Contract, Criterion, Draft } from "./types.js";
import { validateDraft } from "./validate.js";

export type Saved =
	| { ok: true; contract: Contract }
	| { ok: false; errors: string[] };

const unchanged = (before: Criterion, after: Draft["criteria"][number]) =>
	before.text === after.text &&
	before.check.kind === after.check.kind &&
	before.check.how === after.check.how;

// An owner's edit: a criterion that did not change keeps its status and evidence, an edited or new one is
// pending again (what the evaluator saw no longer applies to different words).
export const mergeDraft = (
	previous: Contract | undefined,
	input: Draft,
): Contract => {
	const fresh = freshContract(input);
	const before = new Map(
		(previous?.criteria ?? []).map((item) => [item.id, item]),
	);

	return {
		...fresh,
		criteria: fresh.criteria.map((item, index) => {
			const old = before.get(item.id);
			const edit = input.criteria[index];

			return old && edit && unchanged(old, edit)
				? { ...item, status: old.status, evidence: old.evidence }
				: item;
		}),
	};
};

// The owner's path (RPC `contractSave`, CLI `contract set`). It takes a draft, which cannot carry a status or
// evidence, so no caller of it can change them except by editing a criterion, which resets it.
export const saveDraft = (
	store: ContractStore,
	taskId: string,
	input: unknown,
): Saved => {
	const checked = validateDraft(input);

	if (!checked.ok) {
		return checked;
	}

	const merged = mergeDraft(readContract(store, taskId), checked.value);

	writeContract(store, taskId, merged, true);

	return { ok: true, contract: merged };
};
