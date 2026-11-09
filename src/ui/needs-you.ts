import { Column, Stage } from "../board/ui.js";

// The stage of a task whose pull request is open and waits for a check.
export const PR_OPEN = "pr_open";

// Columns whose cards wait on a person, as the server's attention count has them (src/board/attention.ts).
const NEEDS_YOU: ReadonlySet<Column> = new Set([
	Column.Review,
	Column.NeedsHuman,
]);

// The stages the "all projects" board shows in one "Нужно вам" lane.
export const NEEDS_YOU_STAGES: readonly string[] = [
	Stage.Review,
	PR_OPEN,
	Stage.NeedsHuman,
];

// A pull request waits for a person's check (ADR 0042), and so does a goal's plan (ADR 0046): both are custom
// stages, so the stored column does not follow them and the stage id counts on its own.
export const PLAN_REVIEW_STAGE = "plan_review";

// A task whose effect threw waits on a person in whatever stage it stopped (src/engine/failed.ts).
export const needsYou = (row: {
	column: Column;
	stage?: string;
	effectError?: unknown;
}) =>
	Boolean(row.effectError) ||
	row.stage === PR_OPEN ||
	row.stage === PLAN_REVIEW_STAGE ||
	NEEDS_YOU.has(row.column);

// The stages in board order with the needs-you stages moved next to the first of them, and which ones
// form the lane; no lane when fewer than two of them are shown.
export const needsYouLane = (stages: readonly string[]) => {
	const lane = stages.filter((stage) => NEEDS_YOU_STAGES.includes(stage));

	if (lane.length < 2) {
		return { order: [...stages], lane: [] };
	}

	const first = stages.indexOf(lane[0] ?? "");
	const rest = stages.filter((stage) => !lane.includes(stage));

	return {
		order: [...rest.slice(0, first), ...lane, ...rest.slice(first)],
		lane,
	};
};
