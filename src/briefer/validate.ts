import { plainProblems, russianProblems } from "./plain.js";
import { brief } from "./schema.js";
import type { Brief, BriefContext } from "./types.js";

export type Judged =
	| { ok: true; brief: Brief }
	| { ok: false; errors: string[] };

// What a stale task's recommended option may do: close it, or plan it again.
export const STALE_ACTIONS: ReadonlySet<string> = new Set([
	"cancel",
	"accept",
	"markMerged",
	"epicDone",
	"backlog",
	"stop",
	"replan",
	"rewritePlan",
	"rework",
	"reworkPr",
]);

const optionProblems = (
	report: Brief,
	context: BriefContext,
	keys: ReadonlySet<string>,
) =>
	report.options.flatMap((option, index) => {
		const at = `options[${index}]`;
		const action = context.actions.find(
			(item) => item.effect === option.action,
		);
		const names = context.actions.map((item) => item.effect).join(", ");

		if (!action) {
			return [
				`${at}.action: "${option.action}" is not an action of this stage (${names})`,
			];
		}

		return [
			...plainProblems(`${at}.label`, option.label, keys),
			...plainProblems(`${at}.outcome`, option.outcome, keys),
			...(action.takesText && option.message === ""
				? [
						`${at}.message: ${option.action} gives the agent a text: write the full instruction`,
					]
				: []),
			...(!action.takesText && option.message !== ""
				? [
						`${at}.message: ${option.action} takes no text, nothing would reach the agent: leave it empty`,
					]
				: []),
		];
	});

// The rule must be one the brief was given and pick one of its options (ADR 0077).
const appliedProblems = (
	report: Brief,
	context: BriefContext,
	keys: ReadonlySet<string>,
) => {
	const applied = report.appliedRule;

	if (!applied) {
		return [];
	}

	return [
		...(context.rules.includes(applied.id)
			? []
			: [
					`appliedRule.id: rule ${applied.id} is not one of the owner's rules listed in your brief (${context.rules.join(", ") || "none"})`,
				]),
		...(applied.option >= report.options.length
			? [`appliedRule.option: ${applied.option} names no option (0-based)`]
			: []),
		...plainProblems("appliedRule.why", applied.why, keys),
	];
};

const staleProblems = (report: Brief, context: BriefContext) => {
	const offered = context.actions.some((item) =>
		STALE_ACTIONS.has(item.effect),
	);
	const picked = report.options[report.recommended]?.action ?? "";

	return [
		...(report.staleReason === ""
			? ["staleReason: say why the task is stale"]
			: []),
		...(offered && !STALE_ACTIONS.has(picked)
			? ["recommended: a stale task's recommended option closes or re-plans it"]
			: []),
	];
};

// Everything wrong with a report at once, so the briefer fixes it in one go (ADR 0069); nothing is stored here.
export const judgeBrief = (
	input: unknown,
	context: BriefContext,
	keys: ReadonlySet<string>,
): Judged => {
	const parsed = brief.safeParse(input);

	if (!parsed.success) {
		return {
			ok: false,
			errors: parsed.error.issues.map(
				(issue) => `${issue.path.join(".") || "brief"}: ${issue.message}`,
			),
		};
	}

	const report = parsed.data;
	const labels = report.options.map((option) => option.label);
	const errors = [
		...plainProblems("goal", report.goal, keys),
		...plainProblems("now", report.now, keys),
		...plainProblems("question", report.question, keys),
		...plainProblems("why", report.why, keys),
		...optionProblems(report, context, keys),
		...appliedProblems(report, context, keys),
		...russianProblems("verified", report.verified, false),
		...russianProblems("details", report.details, false),
		...russianProblems("rule", report.rule ?? "", false),
		...(report.recommended >= report.options.length
			? [`recommended: ${report.recommended} names no option (0-based)`]
			: []),
		...(new Set(labels).size < labels.length
			? ["options: two options have the same label"]
			: []),
		...(report.stale
			? [
					...staleProblems(report, context),
					...plainProblems("staleReason", report.staleReason, keys),
				]
			: []),
	];

	return errors.length > 0
		? { ok: false, errors }
		: { ok: true, brief: report };
};
