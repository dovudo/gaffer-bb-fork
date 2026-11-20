import { plainProblems } from "../briefer/index.js";
import type { NewBacklogFlag } from "../store/index.js";
import { type ReviewReport, reviewReport } from "./schema.js";
import { Verdict } from "./types.js";

export type Judged =
	| { ok: true; keep: string[]; flags: NewBacklogFlag[] }
	| { ok: false; errors: string[] };

type Verdicts = ReviewReport["verdicts"];

const rowProblems = (
	row: Verdicts[number],
	boardKeys: ReadonlySet<string>,
): string[] => {
	if (row.verdict === Verdict.Keep) {
		return [];
	}

	const problems = [
		...(row.why === ""
			? [`${row.key}.why: say in a few Russian words why`]
			: []),
		...plainProblems(`${row.key}.why`, row.why, boardKeys),
		...(row.evidence === ""
			? [`${row.key}.evidence: name what you found`]
			: []),
	];

	if (row.verdict === Verdict.Duplicate) {
		const other = row.duplicateOf ?? "";

		if (other === row.key || !boardKeys.has(other)) {
			problems.push(
				`${row.key}.duplicateOf: a duplicate names the key of the other task of this board`,
			);
		}
	}

	return problems;
};

// The report against the tasks the review was given (`sent`: key → task id): one verdict for each, a plain
// Russian `why` and some evidence for every task not kept, the other task's key for a duplicate.
export const judgeReport = (
	input: unknown,
	sent: ReadonlyMap<string, string>,
	boardKeys: ReadonlySet<string>,
): Judged => {
	const parsed = reviewReport.safeParse(input);

	if (!parsed.success) {
		return {
			ok: false,
			errors: parsed.error.issues.map(
				(issue) => `${issue.path.join(".") || "report"}: ${issue.message}`,
			),
		};
	}

	const { verdicts } = parsed.data;
	const keys = verdicts.map((row) => row.key);
	const errors = [
		...keys
			.filter((key) => !sent.has(key))
			.map((key) => `${key}: not one of the tasks you were given`),
		...keys
			.filter((key, index) => keys.indexOf(key) !== index)
			.map((key) => `${key}: given twice`),
		...[...sent.keys()]
			.filter((key) => !keys.includes(key))
			.map((key) => `${key}: no verdict`),
		...verdicts.flatMap((row) => rowProblems(row, boardKeys)),
	];

	if (errors.length > 0) {
		return { ok: false, errors };
	}

	const idOf = (key: string) => sent.get(key) ?? key;

	return {
		ok: true,
		keep: verdicts
			.filter((row) => row.verdict === Verdict.Keep)
			.map((row) => idOf(row.key)),
		flags: verdicts
			.filter((row) => row.verdict !== Verdict.Keep)
			.map((row) => ({
				taskId: idOf(row.key),
				verdict: row.verdict,
				why: row.why,
				evidence: row.evidence,
				duplicateOf:
					row.verdict === Verdict.Duplicate ? (row.duplicateOf ?? null) : null,
			})),
	};
};
