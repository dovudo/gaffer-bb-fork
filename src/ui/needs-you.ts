import { Stage } from "../board/ui.js";

// The stage of a task whose pull request is open and waits for a check.
export const PR_OPEN = "pr_open";

// The stages the "all projects" board shows in one "Needs you" lane.
export const NEEDS_YOU_STAGES: readonly string[] = [
	Stage.Review,
	PR_OPEN,
	Stage.NeedsHuman,
];

// Whether a card waits on a person: the server marks the row from the stage of the task's own pinned spec
// (`attention`, src/spec/roles.ts), so every flow's stage names count, ops `check` included; a task whose
// effect threw waits on a person in whatever stage it stopped (src/engine/failed.ts).
export const needsYou = (row: { attention: boolean; effectError?: unknown }) =>
	Boolean(row.effectError) || row.attention;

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
