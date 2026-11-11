import { CheckKind, type Draft, Priority } from "./types.js";

const GOAL_MAX = 5000;

type Planned = {
	title: string;
	description: string;
	acceptance: readonly string[];
};

// A planned task's contract: its acceptance lines become criteria the evaluator inspects (ADR 0050); the
// goal is the task's title and description. The lines also stay in the description, as before.
export const draftFromPlanTask = (task: Planned): Draft => ({
	goal: `${task.title}\n\n${task.description}`.trim().slice(0, GOAL_MAX),
	criteria: task.acceptance.map((line, index) => ({
		id: `c${index + 1}`,
		text: line,
		priority: Priority.Must,
		check: { kind: CheckKind.Inspect, how: line },
	})),
	gates: [],
	assumptions: [],
	outOfScope: [],
	runbook: null,
});
