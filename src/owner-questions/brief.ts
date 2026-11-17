import type { QuestionBrief, QuestionChoice } from "../store/index.js";

// `--option "<label> :: <consequence>"` (ADR 0068).
export const OPTION_SEPARATOR = "::";

export const MAX_OPTIONS = 3;
const MAX_LABEL = 120;
const MAX_CONSEQUENCE = 300;
const MAX_CONTEXT = 400;
const MAX_WHY = 300;

export type BriefFlags = {
	options: readonly string[];
	recommend?: number | undefined;
	why?: string | undefined;
	context?: string | undefined;
};

type Parsed =
	| { ok: true; brief?: QuestionBrief }
	| { ok: false; reason: string };

const refuse = (reason: string): Parsed => ({ ok: false, reason });

const choiceOf = (raw: string): QuestionChoice | string => {
	const at = raw.indexOf(OPTION_SEPARATOR);
	const label = at < 0 ? "" : raw.slice(0, at).trim();
	const consequence =
		at < 0 ? "" : raw.slice(at + OPTION_SEPARATOR.length).trim();

	if (!label || !consequence) {
		return `--option "${raw}" must be "<option> :: <what happens if it is chosen>"`;
	}

	return label.length > MAX_LABEL || consequence.length > MAX_CONSEQUENCE
		? `--option "${label}" is too long (label up to ${MAX_LABEL}, consequence up to ${MAX_CONSEQUENCE} characters)`
		: { label, consequence };
};

// The options, recommendation and context an asker gives with a question: none or 2-3 options, a recommendation
// (1-based) only with options, a why only with a recommendation.
export const parseBrief = (flags: BriefFlags): Parsed => {
	const parsed = flags.options.map(choiceOf);
	const bad = parsed.find((item) => typeof item === "string");
	const options = parsed.filter((item) => typeof item !== "string");
	const context = flags.context?.trim() || null;
	const why = flags.why?.trim() || null;

	if (bad !== undefined) {
		return refuse(bad);
	}

	if (options.length === 1 || options.length > MAX_OPTIONS) {
		return refuse(
			`give 2 or 3 --option values, or none (got ${options.length})`,
		);
	}

	if (
		flags.recommend !== undefined &&
		(flags.recommend < 1 || flags.recommend > options.length)
	) {
		return refuse(
			options.length === 0
				? "--recommend needs --option values"
				: `--recommend must be between 1 and ${options.length}`,
		);
	}

	if (why !== null && flags.recommend === undefined) {
		return refuse("--why explains --recommend; give both");
	}

	if ((context?.length ?? 0) > MAX_CONTEXT || (why?.length ?? 0) > MAX_WHY) {
		return refuse(
			`--context is up to ${MAX_CONTEXT} and --why up to ${MAX_WHY} characters`,
		);
	}

	if (options.length === 0 && context === null) {
		return { ok: true };
	}

	return {
		ok: true,
		brief: {
			context,
			options,
			recommended: flags.recommend === undefined ? null : flags.recommend - 1,
			why,
		},
	};
};

// The brief of an evaluator's `owner` verdict, already validated (src/evaluator/owner-brief.ts); none without
// options or context.
export const verdictBrief = (report: {
	context: string | null;
	options: QuestionChoice[] | null;
	recommended: number | null;
	why: string | null;
}): QuestionBrief | undefined => {
	const options = report.options ?? [];

	if (options.length === 0 && report.context === null) {
		return undefined;
	}

	return {
		context: report.context,
		options,
		recommended:
			report.recommended === null || options.length === 0
				? null
				: report.recommended - 1,
		why: options.length === 0 ? null : report.why,
	};
};
