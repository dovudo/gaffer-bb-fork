import { clipLine } from "../ui/decision-happened.js";
import type { BoardSnapshot } from "./types.js";

// The snapshot stays under this many characters; the longest list loses its last entries first.
export const MAX_SNAPSHOT = 6000;

type Part = "waiting" | "running" | "goals";

const PARTS: readonly Part[] = ["waiting", "running", "goals"];

const more = (count: number) => (count > 0 ? [`  …and ${count} more`] : []);

const render = (board: BoardSnapshot, keep: Record<Part, number>) => {
	const projects = board.projects.map(
		(project) =>
			`- ${project.prefix} (${project.name}): ${project.lanes.map((lane) => `${lane.title} ${lane.count}`).join(", ") || "empty"}`,
	);
	const waiting = board.waiting
		.slice(0, keep.waiting)
		.map(
			(task) =>
				`- ${task.key} «${clipLine(task.title, 80)}»: ${clipLine(task.question, 200)}${task.recommended ? ` — recommended: ${clipLine(task.recommended, 120)}` : ""}`,
		);
	const running = board.running
		.slice(0, keep.running)
		.map(
			(task) => `- ${task.key} «${clipLine(task.title, 80)}» (${task.lane})`,
		);
	const goals = board.goals
		.slice(0, keep.goals)
		.map(
			(goal) =>
				`- ${goal.key} «${clipLine(goal.title, 80)}»: ${goal.done}/${goal.total}`,
		);

	return [
		"Projects (tasks per lane):",
		...projects,
		"",
		`Waiting for the owner (${board.waiting.length}):`,
		...(waiting.length > 0 ? waiting : ["- none"]),
		...more(board.waiting.length - waiting.length),
		"",
		`Running (${board.running.length}):`,
		...(running.length > 0 ? running : ["- none"]),
		...more(board.running.length - running.length),
		"",
		`Goals (${board.goals.length}):`,
		...(goals.length > 0 ? goals : ["- none"]),
		...more(board.goals.length - goals.length),
	].join("\n");
};

// The board as plain lines: per project the counts by lane, every task that waits for the owner with its question
// and the brief's recommendation, the running tasks and the goals with progress.
export const snapshotText = (board: BoardSnapshot, limit = MAX_SNAPSHOT) => {
	const keep: Record<Part, number> = {
		waiting: board.waiting.length,
		running: board.running.length,
		goals: board.goals.length,
	};
	let text = render(board, keep);

	while (text.length > limit) {
		const longest = PARTS.filter((part) => keep[part] > 0).sort(
			(left, right) => keep[right] - keep[left],
		)[0];

		if (longest === undefined) {
			return `${text.slice(0, limit - 1)}…`;
		}

		keep[longest] -= 1;
		text = render(board, keep);
	}

	return text;
};
