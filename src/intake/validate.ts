import type { z } from "zod";
import { type Checked, validateDraft } from "../contract/index.js";
import { icomProblems } from "./icom.js";
import { briefHead } from "./schema.js";
import { type Brief, HandledBy, type Risk } from "./types.js";

const line = (issue: z.core.$ZodIssue) =>
	`${issue.path.join(".") || "brief"}: ${issue.message}`;

const contractOf = (input: unknown): unknown =>
	typeof input === "object" && input !== null && "contract" in input
		? input.contract
		: undefined;

const riskProblem = (
	item: Risk,
	index: number,
	ids: ReadonlySet<string>,
	draft: Brief["contract"],
): string | null => {
	const where = `risks.${index}.handledBy`;
	const lists: Record<string, number> = {
		[HandledBy.Gate]: draft.gates.length,
		[HandledBy.Assumption]: draft.assumptions.length,
		[HandledBy.OutOfScope]: draft.outOfScope.length,
	};

	if (item.handledBy in lists) {
		return lists[item.handledBy] === 0
			? `${where}: "${item.handledBy}" is named but contract has no such entry; add one or handle the risk by a criterion`
			: null;
	}

	return ids.has(item.handledBy)
		? null
		: `${where}: "${item.handledBy}" is neither a criterion id, "gate", "assumption" nor "outOfScope"`;
};

// Every problem of a brief in one list, so the model (or the person's editor) fixes them in one go: the head
// fields, the contract (all of validateDraft's problems, prefixed `contract.`), and the criteria the brief
// says it added itself, which must exist.
export const validateBrief = (input: unknown): Checked<Brief> => {
	const head = briefHead.safeParse(input);
	const errors = head.success ? [] : head.error.issues.map(line);
	const checked = validateDraft(contractOf(input));

	if (!checked.ok) {
		errors.push(
			...checked.errors.map((error) =>
				error.startsWith("contract: ") ? error : `contract.${error}`,
			),
		);
	}

	if (!head.success || !checked.ok) {
		return { ok: false, errors };
	}

	const ids = new Set(checked.value.criteria.map((item) => item.id));
	const unknown = head.data.proposedCriteria.filter((id) => !ids.has(id));

	for (const id of unknown) {
		errors.push(
			`proposedCriteria: "${id}" is not the id of a criterion in contract.criteria`,
		);
	}

	head.data.risks.forEach((item, index) => {
		const problem = riskProblem(item, index, ids, checked.value);

		if (problem) {
			errors.push(problem);
		}
	});

	const value: Brief = {
		...head.data,
		contract: checked.value,
		proposedCriteria: [...new Set(head.data.proposedCriteria)],
	};

	errors.push(...icomProblems(value));

	return errors.length === 0 ? { ok: true, value } : { ok: false, errors };
};
