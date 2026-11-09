import type { z } from "zod";
import { contract, draft } from "./schema.js";
import type { Checked, Contract, Draft } from "./types.js";

const EVALUATOR_KEYS = ["status", "evidence"];

const issueLine = (issue: z.core.$ZodIssue): string => {
	const where = issue.path.join(".") || "contract";

	if (
		issue.code === "unrecognized_keys" &&
		issue.keys.some((key) => EVALUATOR_KEYS.includes(key))
	) {
		return `${where}: status and evidence are set by the evaluator; remove them`;
	}

	return `${where}: ${issue.message}`;
};

const duplicates = (ids: readonly string[]): string[] => {
	const seen = new Set<string>();
	const repeated = new Set<string>();

	for (const id of ids) {
		if (seen.has(id)) {
			repeated.add(id);
		}

		seen.add(id);
	}

	return [...repeated].map(
		(id) => `criteria: id "${id}" is used more than once`,
	);
};

// Ids written in raw input, even when other parts of it are invalid, so one pass lists every problem.
const rawIds = (input: unknown): string[] => {
	const list =
		typeof input === "object" && input !== null && "criteria" in input
			? input.criteria
			: undefined;

	if (!Array.isArray(list)) {
		return [];
	}

	return list.flatMap((item: unknown) =>
		typeof item === "object" &&
		item !== null &&
		"id" in item &&
		typeof item.id === "string"
			? [item.id]
			: [],
	);
};

// Gives a criterion without an id the next free c<number>.
const withIds = (parsed: z.infer<typeof draft>): Draft => {
	const taken = new Set(parsed.criteria.flatMap((item) => item.id ?? []));
	let next = 1;

	return {
		...parsed,
		criteria: parsed.criteria.map((item) => {
			if (item.id !== undefined) {
				return { ...item, id: item.id };
			}

			while (taken.has(`c${next}`)) {
				next += 1;
			}

			taken.add(`c${next}`);

			return { ...item, id: `c${next}` };
		}),
	};
};

// What an owner may write (CLI file, RPC, interview). Every problem is returned, so it is fixed in one go:
// an empty goal, no criterion or more than 20, a criterion without a way to check, a repeated id, and
// status or evidence, which only the evaluator sets.
export const validateDraft = (input: unknown): Checked<Draft> => {
	const parsed = draft.safeParse(input);
	const errors = parsed.success
		? []
		: parsed.error.issues.map((issue) => issueLine(issue));

	errors.push(...duplicates(rawIds(input)));

	return parsed.success && errors.length === 0
		? { ok: true, value: withIds(parsed.data) }
		: { ok: false, errors };
};

// A stored contract: the shape, and unique ids.
export const validateContract = (input: unknown): Checked<Contract> => {
	const parsed = contract.safeParse(input);
	const errors = parsed.success
		? duplicates(parsed.data.criteria.map((item) => item.id))
		: parsed.error.issues.map((issue) => issueLine(issue));

	return parsed.success && errors.length === 0
		? { ok: true, value: parsed.data }
		: { ok: false, errors };
};
