import { mustsOf } from "../contract/index.js";
import { contractCaveats, passedMusts, unprovenMusts } from "./criteria.js";
import { fallbackSteps, shownOf } from "./grounds.js";
import { type MarkInput, type Marks, ReviewMark } from "./types.js";

const markOf = (ok: boolean) => (ok ? ReviewMark.Passed : ReviewMark.Failed);

const withGit = (input: MarkInput) =>
	Boolean(input.data.branch) && !input.data.noGit;

// The project's checks on the reviewed commit; a task without git or a project without checks has none.
const checksOf = (input: MarkInput): ReviewMark => {
	const { review } = input.data;

	if (!withGit(input)) {
		return ReviewMark.NotRun;
	}

	if (review && review.verify.length === 0) {
		return ReviewMark.NotRun;
	}

	return markOf(Boolean(review?.verify.every((check) => check.ok)));
};

// The AI review passed (or skipped docs) for the very commit the checks ran on.
const aiOf = (input: MarkInput): ReviewMark => {
	const { review, aiVerdict } = input.data;

	if (!input.applies.ai || !withGit(input)) {
		return ReviewMark.NotRun;
	}

	return markOf(Boolean(review && aiVerdict?.sha === review.reviewedSha));
};

// The evaluator's last verdict was done for the reviewed commit, and every must it can judge has evidence.
const evaluatorOf = (input: MarkInput): ReviewMark => {
	const { contract, data } = input;

	if (!input.applies.evaluator || !contract) {
		return ReviewMark.NotRun;
	}

	const judged = data.judgedDone;
	const sameCommit =
		!withGit(input) || judged?.sha === (data.review?.reviewedSha ?? null);

	return markOf(
		judged !== undefined && sameCommit && unprovenMusts(contract).length === 0,
	);
};

// The marks of a task that waits for the owner's verdict (ADR 0082, 0083).
export const marksOf = (input: MarkInput): Marks => {
	const { contract, data } = input;

	return {
		sha: data.review?.reviewedSha ?? data.judgedDone?.sha ?? null,
		checks: checksOf(input),
		ai: aiOf(input),
		evaluator: evaluatorOf(input),
		questions: markOf(input.blocking === 0),
		passed: contract ? passedMusts(contract) : 0,
		total: contract ? mustsOf(contract).length : 0,
		blocking: input.blocking,
		shown: contract ? shownOf(contract) : [],
		unchecked: data.preCheck?.unchecked ?? null,
		steps:
			data.preCheck?.howToCheck?.length ??
			(contract ? fallbackSteps(contract).length : 0),
		// The check's own caveats once it passed (ADR 0083), else what the contract shows now.
		caveats:
			data.preCheck?.caveats ?? (contract ? contractCaveats(contract) : []),
	};
};
