import { Column, Stage } from "../board/ui.js";

// Columns whose cards wait on a person, as the server's attention count has them (src/board/attention.ts).
const NEEDS_YOU: ReadonlySet<Column> = new Set([
	Column.Review,
	Column.NeedsHuman,
]);

// The stages the "all projects" board shows in one "Нужно вам" lane.
export const NEEDS_YOU_STAGES: readonly string[] = [
	Stage.Review,
	Stage.NeedsHuman,
];

// A goal's plan waits for a person too, though its column is the flow's own (ADR 0042).
export const PLAN_REVIEW_STAGE = "plan_review";

export const needsYou = (row: { column: Column; stage?: string }) =>
	NEEDS_YOU.has(row.column) || row.stage === PLAN_REVIEW_STAGE;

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
