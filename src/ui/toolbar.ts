// The one-row toolbar of the Gaffer page: what the project picker says, the count on «Фильтры», the folded line
// of several notices, and the bottleneck's wait in its lane header (the banner it replaces). Browser-safe.
import type { Bottleneck } from "../board/ui.js";
import { plural } from "../notify/plural.js";
import { durationText, laneAvgText } from "./flow-text.js";
import { LaneId } from "./lane-table.js";
import { ALL_PROJECTS } from "./rule-text.js";
import type { Filters } from "./types.js";

// Up to this many picked prefixes are named; more are counted.
const NAMED = 2;

// The picker on a project's own board names it; on «Все проекты» it names the projects the board is narrowed to.
export const pickerLabel = (
	current: { prefix: string; projectName: string } | null,
	all: boolean,
	picked: readonly { prefix: string }[],
): string => {
	if (!all) {
		return current ? `${current.prefix} · ${current.projectName}` : "Проект";
	}

	if (picked.length === 0) {
		return ALL_PROJECTS;
	}

	const named = picked
		.slice(0, NAMED)
		.map((item) => item.prefix)
		.join(", ");

	return picked.length > NAMED ? `${named} +${picked.length - NAMED}` : named;
};

// How many of the filters behind «Фильтры» are on: priority, label, hide done/canceled.
export const filterCount = (filters: Filters) =>
	[filters.priority !== "", filters.label !== "", filters.hideClosed].filter(
		Boolean,
	).length;

// The folded line of several notices: «2 предупреждения».
export const noticesLine = (count: number) =>
	`${count} ${plural(count, "предупреждение", "предупреждения", "предупреждений")}`;

// The one wait figure of a lane header (phase E), never two: in the lane that holds the work up, how long its cards
// wait (`hot`, To start: that no slot is free); elsewhere the lane's usual time; null without either.
export const laneFigure = (
	flow: { avgMs: number | null } | undefined,
	bottleneck: Bottleneck,
	lane: LaneId,
): { text: string; hot: boolean } | null => {
	if (bottleneck !== null && bottleneck.lane === lane) {
		return {
			text:
				lane === LaneId.Start
					? "no free slot"
					: `avg ${durationText(bottleneck.waitMs)}`,
			hot: true,
		};
	}

	const usual = laneAvgText(flow);

	return usual === null ? null : { text: usual, hot: false };
};

// A run of «Найти незаконченное» just ended: it was going at the last look and is not now.
export const runEnded = (wasRunning: boolean, running: boolean) =>
	wasRunning && !running;
