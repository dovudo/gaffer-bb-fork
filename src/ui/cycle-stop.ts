import type { CycleView, LayoutAction } from "../board/ui.js";

// Why the loop stopped, in a plain sentence, and what a person can do (ADR 0054).

export enum StopKind {
	Stalled = "stalled",
	Drift = "drift",
	Exhausted = "exhausted",
	Owner = "owner",
	Unavailable = "unavailable",
	Budget = "budget",
	Other = "other",
}

const KINDS: [RegExp, StopKind][] = [
	[/^Evaluator: stalled/, StopKind.Stalled],
	[/^Evaluator: the builder went out of scope/, StopKind.Drift],
	[/^Evaluator: rounds exhausted/, StopKind.Exhausted],
	[/^Evaluator needs you/, StopKind.Owner],
	[/^Evaluator did not run/, StopKind.Unavailable],
	[/^Token budget exceeded/, StopKind.Budget],
];

export const stopKind = (reason: string): StopKind =>
	KINDS.find(([pattern]) => pattern.test(reason))?.[1] ?? StopKind.Other;

export const stopSentence = (
	reason: string,
	cycle: Pick<CycleView, "maxRounds">,
) => {
	switch (stopKind(reason)) {
		case StopKind.Stalled:
			return "The evaluator stopped the task: the last two rounds moved no criterion.";
		case StopKind.Drift:
			return "The evaluator stopped the task: the builder went out of scope two rounds in a row.";
		case StopKind.Exhausted:
			return `The task used all ${cycle.maxRounds} rounds and some criteria are still not passed.`;
		case StopKind.Owner:
			return "The evaluator needs a decision or an action from you.";
		case StopKind.Unavailable:
			return "The evaluator could not run, so the result is not checked.";
		case StopKind.Budget:
			return "The token budget ran out.";
		case StopKind.Other:
			return "The task stopped and needs you.";
	}
};

// The stage actions that fit each stop, by effect name, in the order they are offered.
const OFFER: Record<StopKind, string[]> = {
	[StopKind.Stalled]: ["restart", "retry", "rebuild"],
	[StopKind.Drift]: ["restart", "retry", "rebuild"],
	[StopKind.Exhausted]: ["restart", "retry", "rebuild"],
	[StopKind.Owner]: ["answer", "evalRetry"],
	[StopKind.Unavailable]: ["evalRetry"],
	[StopKind.Budget]: [],
	[StopKind.Other]: [],
};

const FIRST_STEP: Record<StopKind, string> = {
	[StopKind.Stalled]:
		"Edit the contract or the description if the goal is unclear",
	[StopKind.Drift]: "Check the out-of-scope list in the contract",
	[StopKind.Exhausted]: "Edit the contract if a criterion is too strict",
	[StopKind.Owner]: "Do what the evaluator asked",
	[StopKind.Unavailable]: "Check the evaluator's model settings",
	[StopKind.Budget]: "Raise the limit under Tokens and continue",
	[StopKind.Other]: "Read the reason above",
};

const quoted = (labels: string[]) =>
	labels.map((label) => `“${label}”`).join(" or ");

export const stopAdvice = (
	reason: string,
	actions: readonly Pick<LayoutAction, "effect" | "label">[],
) => {
	const kind = stopKind(reason);
	const labels = OFFER[kind].flatMap((effect) =>
		actions.filter((action) => action.effect === effect).map((a) => a.label),
	);
	const cancel = actions.find((action) => action.effect === "cancel");
	const then = labels.length > 0 ? `, then use ${quoted(labels)}` : "";
	const end = cancel ? `. Or use “${cancel.label}”.` : ".";

	return `${FIRST_STEP[kind]}${then}${end}`;
};
