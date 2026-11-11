import {
	CheckKind,
	type Contract,
	CriterionStatus,
	isWant,
} from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { movedNothing, openIds, passedIds } from "./progress.js";
import { StopCause, stopOf } from "./stop.js";
import { Drift, Outcome, type Verdict } from "./types.js";

// Where the task goes after the evaluator's verdict, and what its data keeps (ADR 0052).
export type Route =
	// `why`: a gate the code found itself (ADR 0056), when the evaluator's own verdict did not name one.
	| { to: "done"; human: boolean; why?: string }
	| { to: "rework"; next: string }
	| { to: "wait"; until: string; waitFor: string }
	| { to: "human"; reason: string };

export type Decision = {
	route: Route;
	// The loop's counters after this round; the effect merges them over the task's data.
	data: Pick<
		BoardData,
		| "evalRound"
		| "evalProgress"
		| "evalStalled"
		| "evalMajorDrift"
		| "evalPivoted"
	>;
};

type Input = {
	before: Contract;
	after: Contract;
	verdict: Verdict;
	data: BoardData;
	round: number;
	maxRounds: number;
};

const REVERT = {
	[Drift.Minor]: "Revert these unrelated changes",
	[Drift.Major]: "Revert these out-of-scope changes and do not repeat them",
};

// The builder's instructions: a revert comes first when the evaluator saw drift, then its own `next`.
export const nextWithRevert = (verdict: Verdict): string => {
	const next = verdict.next ?? "";

	return verdict.drift === Drift.None
		? next
		: `${REVERT[verdict.drift]}: ${verdict.driftNote ?? "see the evaluator's note"}. Then: ${next}`;
};

const open = (after: Contract) =>
	after.criteria
		.filter((item) => openIds(after).includes(item.id))
		.map((item) => `${item.id} ${item.text}`)
		.join("; ");

// Counters that survive a round that sends the builder back. A major drift is not credited as progress
// (the count stays where it was) and counts as a round that moved nothing.
const counters = (input: Input, stuck: boolean, major: boolean) => {
	const { data, before, after, round } = input;
	const progress = data.evalProgress ?? [];
	const credited = major
		? (progress.at(-1) ?? passedIds(before).length)
		: passedIds(after).length;

	return {
		evalRound: round,
		evalProgress: [...progress, credited],
		evalStalled: stuck ? (data.evalStalled ?? 0) + 1 : 0,
		evalMajorDrift: major ? (data.evalMajorDrift ?? 0) + 1 : 0,
		evalPivoted: stuck,
	};
};

// Points a stop reason at the Kepner-Tregoe analysis the stop comment carries (ADR 0062).
const analysed = (verdict: Verdict): string =>
	verdict.analysis
		? ` Analysis (IS / IS NOT table in the evaluator's comment): most likely cause: ${verdict.analysis.cause}. Cheapest test: ${verdict.analysis.test}`
		: "";

const sendBack = (input: Input): Decision => {
	const { verdict, after, round, maxRounds } = input;
	const major = verdict.drift === Drift.Major;
	const stuck = movedNothing(input.before, after) || major;
	const next = counters(input, stuck, major);
	const route = (reason: string): Decision => ({
		route: { to: "human", reason },
		data: next,
	});

	const stop = stopOf({
		stalled: next.evalStalled,
		majorDrift: next.evalMajorDrift,
		round,
		maxRounds,
	});

	if (stop === StopCause.Drift) {
		return route(
			`Evaluator: the builder went out of scope two rounds in a row: ${verdict.driftNote ?? "see the last comment"}. Not passed: ${open(after) || "none"}${analysed(verdict)}`,
		);
	}

	if (stop === StopCause.Stalled) {
		return route(
			`Evaluator: stalled, the last two rounds moved no criterion. Not passed: ${open(after)}. Last instructions: ${verdict.next ?? "none"}${analysed(verdict)}`,
		);
	}

	if (stop === StopCause.Rounds) {
		return route(
			`Evaluator: rounds exhausted (${round} of ${maxRounds}). Not passed: ${open(after) || "none"}${analysed(verdict)}`,
		);
	}

	return {
		route: { to: "rework", next: nextWithRevert(verdict) },
		data: next,
	};
};

// The evaluator's report turned into a route and new counters. Pure: the effect applies it.
export const decide = (input: Input): Decision => {
	const { verdict, after, data } = input;

	// A question that does not block goes to the owner's queue and the round goes on as a continue (ADR 0057).
	if (
		verdict.verdict === Outcome.Continue ||
		(verdict.verdict === Outcome.Owner && !verdict.blocking)
	) {
		return sendBack(input);
	}

	const unchanged = {
		evalRound: data.evalRound ?? 0,
		evalProgress: data.evalProgress ?? [],
		evalStalled: data.evalStalled ?? 0,
		evalMajorDrift: data.evalMajorDrift ?? 0,
		evalPivoted: data.evalPivoted ?? false,
	};

	if (verdict.verdict === Outcome.Done) {
		const unconfirmed = after.criteria.some(
			(item) =>
				!isWant(item) &&
				item.check.kind === CheckKind.Owner &&
				item.status !== CriterionStatus.Passed,
		);

		return {
			route: { to: "done", human: verdict.gate || unconfirmed },
			data: unchanged,
		};
	}

	if (verdict.verdict === Outcome.Wait) {
		return {
			route: {
				to: "wait",
				until: verdict.waitUntil ?? "",
				waitFor: verdict.waitFor ?? "",
			},
			data: unchanged,
		};
	}

	return {
		route: {
			to: "human",
			reason: `Evaluator needs you: ${verdict.question ?? "see the last comment"}`,
		},
		data: unchanged,
	};
};
