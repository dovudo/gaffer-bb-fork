import { ReviewMark, type ReviewView } from "../board/ui.js";

type Marks = NonNullable<ReviewView["marks"]>;

// One mark of a Review card as it reads: «Checks ✓», «Evaluator ✓ 4/4», «AI review —» (ADR 0082).
export type MarkCell = { name: string; mark: ReviewMark; text: string };

const SIGN: Readonly<Record<ReviewMark, string>> = {
	[ReviewMark.Passed]: "✓",
	[ReviewMark.Failed]: "✗",
	[ReviewMark.NotRun]: "не запускался",
};

const cell = (name: string, mark: ReviewMark, after = ""): MarkCell => ({
	name,
	mark,
	text: `${name} ${SIGN[mark]}${after}`,
});

export const markCells = (marks: Marks): MarkCell[] => [
	cell("Checks", marks.checks),
	cell("AI review", marks.ai),
	cell(
		"Evaluator",
		marks.evaluator,
		marks.evaluator === ReviewMark.NotRun
			? ""
			: ` ${marks.passed}/${marks.total}`,
	),
	cell(
		"Questions",
		marks.questions,
		marks.blocking > 0 ? ` ${marks.blocking}` : "",
	),
];

// The commit the marks are about, short.
export const shortSha = (sha: string | null) => (sha ? sha.slice(0, 7) : null);

// The recommendation under the marks. A card the check passed is never told to send the result back; one the
// owner moved here by hand with a mark not met says which, so the owner checks it.
export const recommendation = (marks: Marks): string => {
	const failed = markCells(marks).filter(
		(item) => item.mark === ReviewMark.Failed,
	);

	if (failed.length > 0) {
		return `Проверьте сами: не пройдено — ${failed.map((item) => item.name).join(", ")}`;
	}

	if (marks.caveats.length > 0) {
		return `Рекомендация: принять с оговоркой: ${marks.caveats.join("; ")}`;
	}

	return marks.total > 0
		? `Рекомендация: принять — все ${marks.total} критериев с доказательствами`
		: "Рекомендация: принять";
};
