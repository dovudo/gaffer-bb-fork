import { ReviewMark, type ReviewView } from "../board/ui.js";
import { plural } from "../notify/plural.js";

const MINUTES_PER_STEP = 2;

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

// Why accepting is safe, from what was actually shown (ADR 0084): never generic.
const groundsOf = (marks: Marks): string => {
	if (marks.evaluator === ReviewMark.NotRun) {
		return marks.checks === ReviewMark.Passed
			? "проверки зелёные; evaluator в этом потоке не запускался, критерии смотрите сами"
			: "evaluator в этом потоке не запускался, критерии смотрите сами";
	}

	return marks.shown.length > 0
		? `показано: ${marks.shown.join("; ")}`
		: "evaluator не назвал, чем показал критерии";
};

// What was not checked on the real system; nothing to add when the evaluator checked everything there.
const gapsOf = (marks: Marks): string => {
	if (marks.evaluator === ReviewMark.NotRun) {
		return "";
	}

	if (marks.unchecked === null) {
		return " Что не проверено на живой системе, evaluator не указал.";
	}

	return marks.unchecked.length > 0
		? ` Не проверено на живой системе: ${marks.unchecked.join("; ")}.`
		: "";
};

// The recommendation under the marks. A card the check passed is never told to send the result back; one the
// owner moved here by hand with a mark not met says which, so the owner checks it.
export const recommendation = (marks: Marks): string => {
	const failed = markCells(marks).filter(
		(item) => item.mark === ReviewMark.Failed,
	);

	if (failed.length > 0) {
		return `Проверьте сами: не пройдено — ${failed.map((item) => item.name).join(", ")}`;
	}

	const head =
		marks.caveats.length > 0
			? `принять с оговоркой: ${marks.caveats.join("; ")}`
			: "принять";

	return `Рекомендация: ${head} — ${groundsOf(marks)}.${gapsOf(marks)}`;
};

// «Проверить: 3 шага, ~6 мин»: the hand check the packet lists, about two minutes a step; null without steps.
export const checkLine = (steps: number): string | null =>
	steps > 0
		? `Проверить: ${steps} ${plural(steps, "шаг", "шага", "шагов")}, ~${steps * MINUTES_PER_STEP} мин`
		: null;
