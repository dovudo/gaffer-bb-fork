import { Stage } from "../board/ui.js";
import { needsYou } from "./needs-you.js";

export type ProjectCounts = Record<string, { open: number; needYou: number }>;

const CLOSED: readonly string[] = [Stage.Done, Stage.Canceled];

type CountRow = {
	tracker?: string | undefined;
	stage: string;
	attention: boolean;
	effectError?: unknown;
};

// Per project: the tasks not done or cancelled, and how many of those wait on a person.
export const projectCounts = (rows: readonly CountRow[]): ProjectCounts => {
	const counts: ProjectCounts = {};

	for (const row of rows) {
		if (row.tracker === undefined || CLOSED.includes(row.stage)) {
			continue;
		}

		const held = counts[row.tracker] ?? { open: 0, needYou: 0 };

		counts[row.tracker] = {
			open: held.open + 1,
			needYou: held.needYou + (needsYou(row) ? 1 : 0),
		};
	}

	return counts;
};

// "3 open · 1 needs you", "no open tasks".
export const countsText = (
	counts: { open: number; needYou: number } | undefined,
) => {
	if (!counts || counts.open === 0) {
		return "no open tasks";
	}

	return counts.needYou > 0
		? `${counts.open} open · ${counts.needYou} need you`
		: `${counts.open} open`;
};
