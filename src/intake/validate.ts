import type { z } from "zod";
import { type Checked, validateDraft } from "../contract/index.js";
import { briefHead } from "./schema.js";
import type { Brief } from "./types.js";

const line = (issue: z.core.$ZodIssue) =>
	`${issue.path.join(".") || "brief"}: ${issue.message}`;

const contractOf = (input: unknown): unknown =>
	typeof input === "object" && input !== null && "contract" in input
		? input.contract
		: undefined;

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

	return errors.length === 0
		? {
				ok: true,
				value: {
					...head.data,
					contract: checked.value,
					proposedCriteria: [...new Set(head.data.proposedCriteria)],
				},
			}
		: { ok: false, errors };
};
