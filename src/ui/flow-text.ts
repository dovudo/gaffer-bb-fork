import type { Bottleneck } from "../board/ui.js";
import { LANES, LaneId } from "./lane-table.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const tenths = (value: number) => String(Math.round(value * 10) / 10);

// A span for the lane headers, the table and the bottleneck reason: "20 min", "9 h", "2.5 h", "3 d".
export const durationText = (ms: number): string => {
	if (ms < HOUR) {
		return `${Math.max(1, Math.round(ms / MINUTE))} min`;
	}

	return ms < 2 * DAY ? `${tenths(ms / HOUR)} h` : `${tenths(ms / DAY)} d`;
};

// The muted "avg 2 h" of a lane header; null while the lane has no finished visit in the window.
export const laneAvgText = (flow: { avgMs: number | null } | undefined) =>
	flow?.avgMs == null ? null : `avg ${durationText(flow.avgMs)}`;

// The tooltip of that text: "p85 5 h · 12 visits in 14 days".
export const laneAvgTip = (
	flow: { p85Ms: number | null; visits: number } | undefined,
	days: number,
) =>
	flow?.p85Ms == null
		? undefined
		: `p85 ${durationText(flow.p85Ms)} · ${flow.visits} ${flow.visits === 1 ? "visit" : "visits"} in ${days} days`;

// The bottleneck in one sentence: the tooltip of its wait in the lane header (laneWaitText). `link` is the old
// banner's «Show them»; the lane itself shows them now.
export const bannerOf = (
	bottleneck: Bottleneck,
): { text: string; link: string | null } | null => {
	if (bottleneck === null) {
		return null;
	}

	const { lane, cards, waitMs } = bottleneck;

	if (lane === LaneId.Start) {
		return {
			text: `Bottleneck: To start — ${cards} tasks wait for a free slot. Raise Max running or finish running ones.`,
			link: null,
		};
	}

	const title = LANES.find((entry) => entry.id === lane)?.title ?? lane;

	return {
		text: `Bottleneck: ${title} — ${cards} cards wait ${durationText(waitMs)} on average. Clearing them moves the most work.`,
		link: lane === LaneId.NeedsYou ? "Show them" : null,
	};
};

// Throughput as the table prints it.
export const throughputText = (perDay: number) =>
	`${perDay === 0 ? "0" : String(perDay)} done per day`;
