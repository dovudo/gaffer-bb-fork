import {
	applyEvaluation,
	CheckKind,
	type Contract,
	CriterionStatus,
	isWant,
} from "../contract/index.js";
import { trizProblems, trizReference } from "../prompt/triz.js";
import { mentions } from "./mentions.js";
import { ownerBriefProblems } from "./owner-brief.js";
import { movedNothing, openIds } from "./progress.js";
import { type OpenQuestion, openQuestionProblems } from "./questions.js";
import { verdict } from "./schema.js";
import { StopCause, stopOf } from "./stop.js";
import {
	Drift,
	MAX_WAIT_HOURS,
	Outcome,
	PIVOT_PREFIX,
	type RoundContext,
	type Verdict,
} from "./types.js";

export type Judged =
	| { ok: true; verdict: Verdict; after: Contract }
	| { ok: false; errors: string[] };

const HOUR_MS = 3_600_000;
const WITH_ZONE = /(Z|[+-]\d\d:?\d\d)$/i;

const waitProblems = (input: Verdict, now: number): string[] => {
	const problems: string[] = [];
	const until = input.waitUntil;

	if (!until) {
		problems.push(
			"wait needs waitUntil: an ISO 8601 time with a zone, within the next 24 hours",
		);
	} else if (!WITH_ZONE.test(until) || Number.isNaN(Date.parse(until))) {
		problems.push(
			`waitUntil "${until}" is not an ISO 8601 time with a zone (for example 2026-01-31T14:30:00Z)`,
		);
	} else if (Date.parse(until) <= now) {
		problems.push(
			`waitUntil ${until} is in the past: the time now is ${new Date(now).toISOString()}`,
		);
	} else if (Date.parse(until) > now + MAX_WAIT_HOURS * HOUR_MS) {
		problems.push(
			`waitUntil ${until} is more than ${MAX_WAIT_HOURS} hours ahead: wait at most ${MAX_WAIT_HOURS} hours and ask for the next wait after it`,
		);
	}

	if (!input.waitFor) {
		problems.push("wait needs waitFor: what to check when the wait is over");
	}

	return problems;
};

const doneProblems = (
	after: Contract,
	open: readonly OpenQuestion[],
): string[] => [
	...after.criteria
		.filter((item) => !isWant(item))
		.filter((item) =>
			item.check.kind === CheckKind.Owner
				? item.status === CriterionStatus.Failed
				: item.status !== CriterionStatus.Passed,
		)
		.map(
			(item) =>
				`done is refused: ${item.id} is ${item.status}. done needs every must criterion passed (a want never blocks it); use continue and name ${item.id} in next`,
		),
	...openQuestionProblems(after, open),
];

const continueProblems = (
	input: Verdict,
	before: Contract,
	after: Contract,
	context: RoundContext,
): string[] => {
	const problems: string[] = [];
	const open = openIds(after);
	const named = open.length > 0 ? open : after.criteria.map((item) => item.id);

	if (!input.next) {
		return ["continue needs next: what the builder must do, naming criteria"];
	}

	if (!named.some((id) => mentions(input.next ?? "", id))) {
		problems.push(
			`next must name the id of a criterion still to do (${named.join(", ")}): the builder works only on listed criteria`,
		);
	}

	const stuck = movedNothing(before, after) || input.drift === Drift.Major;

	if (
		stuck &&
		!context.pivoted &&
		!input.next.toLowerCase().startsWith(PIVOT_PREFIX.toLowerCase())
	) {
		problems.push(
			`this round moved no criterion: next must start with "${PIVOT_PREFIX} the previous approach did not move <id>." and name another way`,
		);
	}

	if (stuck && !context.pivoted) {
		const template = trizProblems(input.next);

		if (template.length > 0) {
			problems.push(
				`a different approach follows the TRIZ template: "${PIVOT_PREFIX} the previous approach did not move <id>. Contradiction: improving X worsens Y (or: we need X and not-X). Ideal final result: the result arrives by itself, without <cost>. Try: <one or two TRIZ principles named and applied concretely>". ${template.join("; ")}.\n${trizReference()}`,
			);
		}
	}

	return problems;
};

const STOP_WHY: Record<StopCause, string> = {
	[StopCause.Stalled]: "the last two rounds moved no criterion",
	[StopCause.Rounds]: "the rounds are used up",
	[StopCause.Drift]: "this is the second major drift in a row",
};

// A report that sends the builder back and so stops the task for a person needs the Kepner-Tregoe analysis (ADR 0062).
const analysisProblems = (
	input: Verdict,
	before: Contract,
	after: Contract,
	context: RoundContext,
): string[] => {
	const major = input.drift === Drift.Major;
	const stuck = movedNothing(before, after) || major;
	const stop = stopOf({
		stalled: stuck ? (context.stalled ?? 0) + 1 : 0,
		majorDrift: major ? (context.majorDrift ?? 0) + 1 : 0,
		round: context.round,
		maxRounds: context.maxRounds,
	});

	return stop && !input.analysis
		? [
				`analysis is required: this report stops the task for a person (${STOP_WHY[stop]}). Give an IS / IS NOT table for What (what fails / what works), Where (which criteria, files or parts / which not), When (since which round / before), Extent (how many criteria, how much), then cause (the most likely cause) and test (the cheapest test to confirm it)`,
			]
		: [];
};

// What the evaluator's report must satisfy before it is stored (ADR 0052). Every problem is returned at once,
// so the evaluator fixes them in the same thread; nothing is stored here.
export const judge = (
	before: Contract,
	input: unknown,
	context: RoundContext,
	now: number,
	// The task's unanswered questions to the owner (ADR 0057); done is refused while they stand in its way.
	open: readonly OpenQuestion[] = [],
): Judged => {
	const parsed = verdict.safeParse(input);

	if (!parsed.success) {
		return {
			ok: false,
			errors: parsed.error.issues.map(
				(issue) => `${issue.path.join(".") || "verdict"}: ${issue.message}`,
			),
		};
	}

	const report = parsed.data;
	const applied = applyEvaluation(before, report.criteria);

	if (!applied.ok) {
		return { ok: false, errors: applied.errors };
	}

	const judged = new Set(report.criteria.map((item) => item.id));
	const errors = before.criteria
		.filter((item) => !judged.has(item.id))
		.map((item) => `${item.id}: not judged: judge every criterion`);

	if (report.drift !== Drift.None && !report.driftNote) {
		errors.push("driftNote is required: name each drifting file or action");
	}

	if (
		report.drift !== Drift.None &&
		(report.verdict === Outcome.Done || report.verdict === Outcome.Wait)
	) {
		errors.push(
			`drift is ${report.drift}: the verdict must be continue (the builder reverts it first) or owner, not ${report.verdict}`,
		);
	}

	if (report.verdict === Outcome.Done) {
		errors.push(...doneProblems(applied.contract, open));
	}

	if (report.verdict === Outcome.Continue) {
		errors.push(...continueProblems(report, before, applied.contract, context));
		errors.push(...analysisProblems(report, before, applied.contract, context));
	}

	if (report.verdict === Outcome.Wait) {
		errors.push(...waitProblems(report, now));
	}

	if (report.verdict === Outcome.Owner && !report.question) {
		errors.push("owner needs question: one concrete action or question");
	}

	if (report.verdict === Outcome.Owner) {
		errors.push(...ownerBriefProblems(report));
	}

	// A question that does not block is a round that goes on (ADR 0057): the builder needs its instructions.
	if (report.verdict === Outcome.Owner && !report.blocking) {
		errors.push(
			...(report.next
				? [
						...continueProblems(report, before, applied.contract, context),
						...analysisProblems(report, before, applied.contract, context),
					]
				: [
						"owner with blocking false needs next: the builder goes on with the other criteria, name the ids still to do (or set blocking true to stop the task)",
					]),
		);
	}

	return errors.length > 0
		? { ok: false, errors }
		: { ok: true, verdict: report, after: applied.contract };
};
