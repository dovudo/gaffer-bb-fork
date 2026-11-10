import type { CycleBrief, CycleView } from "../board/ui.js";

// Text and numbers of the cycle block and the list chip (ADR 0054). Pure: the components only draw them.

export const roundText = (cycle: Pick<CycleView, "round" | "maxRounds">) =>
	`Round ${Math.max(1, cycle.round)} of ${cycle.maxRounds}`;

export const progressText = (progress: CycleView["progress"]) =>
	`${progress.passed} of ${progress.total} passed`;

// 0 to 100, whole numbers; an empty contract is 0 and more passed than counted stays at 100.
export const progressPercent = (progress: CycleView["progress"]) =>
	progress.total <= 0
		? 0
		: Math.min(100, Math.round((progress.passed / progress.total) * 100));

// "r2/6 · 3/4": the round and the criteria passed, for a list row.
export const chipText = (brief: CycleBrief) =>
	`r${Math.max(1, brief.round)}/${brief.maxRounds} · ${brief.passed}/${brief.total}`;

export const chipLabel = (brief: CycleBrief) =>
	`Round ${Math.max(1, brief.round)} of ${brief.maxRounds}, ${brief.passed} of ${brief.total} criteria passed`;

// At most `max` characters, the last one "…" when the text was cut; whitespace at the ends is dropped.
export const clip = (text: string, max: number) => {
	const value = text.trim();

	return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
};

export type CycleBadge = { kind: "stalled" | "drift"; text: string };

const rounds = (count: number) => (count === 1 ? "1 round" : `${count} rounds`);

// Words, not colors: a badge says what is wrong.
export const cycleBadges = (
	cycle: Pick<CycleView, "stalled" | "majorDrift">,
): CycleBadge[] => [
	...(cycle.stalled > 0
		? [
				{
					kind: "stalled" as const,
					text: `Stalled: no progress for ${rounds(cycle.stalled)}`,
				},
			]
		: []),
	...(cycle.majorDrift > 0
		? [
				{
					kind: "drift" as const,
					text: `Drift: out of scope for ${rounds(cycle.majorDrift)} in a row`,
				},
			]
		: []),
];

export type SparkPoint = { x: number; y: number };

// The passed count after each round as points in a width by height box, y up; the top is the contract's total.
export const sparkPoints = (
	history: readonly number[],
	total: number,
	width: number,
	height: number,
): SparkPoint[] =>
	history.map((passed, index) => ({
		x:
			history.length === 1 ? width / 2 : (index / (history.length - 1)) * width,
		y: total <= 0 ? height : height - Math.min(1, passed / total) * height,
	}));

export const sparkLabel = (history: readonly number[]) =>
	history.length === 0
		? "No rounds judged yet"
		: `Criteria passed after each round: ${history.join(", ")}`;

const HOUR = 3_600_000;

// "in 20 min", "in 3 h", "now": how far the wake time is from `now` (both epoch milliseconds).
export const waitIn = (until: number, now: number) => {
	const left = until - now;

	if (left <= 0) {
		return "due now";
	}

	return left < HOUR
		? `in ${Math.max(1, Math.round(left / 60_000))} min`
		: `in ${Math.round(left / HOUR)} h`;
};

// The waiting line; `when` is the wake time already formatted for the reader.
export const waitLine = (when: string, waitFor: string | null) =>
	waitFor
		? `Waiting until ${when}, then it checks: ${waitFor}`
		: `Waiting until ${when}`;
