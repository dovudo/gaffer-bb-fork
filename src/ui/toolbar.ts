// The one-row toolbar of the Gaffer page: what the project picker says, the count on «Фильтры», the folded line
// of several notices, and the bottleneck's wait in its lane header (the banner it replaces). Browser-safe.
import type { Bottleneck } from "../board/ui.js";
import { plural } from "../notify/plural.js";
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

const HOUR = 3_600_000;

// A wait as the lane header says it: «40 мин», «22 ч», «3 д».
export const waitRu = (ms: number) => {
	if (ms < HOUR) {
		return `${Math.max(1, Math.round(ms / 60_000))} мин`;
	}

	return ms < 48 * HOUR
		? `${Math.round(ms / HOUR)} ч`
		: `${Math.round(ms / (24 * HOUR))} д`;
};

// The bottleneck's words in its own lane header: how long its cards wait (To start: that they wait for a slot);
// null in every other lane and while no lane stands out.
export const laneWaitText = (
	bottleneck: Bottleneck,
	lane: LaneId,
): string | null => {
	if (bottleneck === null || bottleneck.lane !== lane) {
		return null;
	}

	return lane === LaneId.Start
		? "ждут свободного слота"
		: `ждут в среднем ${waitRu(bottleneck.waitMs)}`;
};

// A run of «Найти незаконченное» just ended: it was going at the last look and is not now.
export const runEnded = (wasRunning: boolean, running: boolean) =>
	wasRunning && !running;
