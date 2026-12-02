import type { BoardLayout, BoardRow, LayoutAction } from "../board/ui.js";
import type { FocusReads, FocusSection, FocusWrites } from "../ui/index.js";

// What `queue`, `decide` and `steer` read and write (ADR 0094). The plugin server builds it over the board's own
// handlers (src/server/focus-source.ts), so they run what the Focus view runs over RPC.
export type FocusSource = {
	rows: (trackerId: string) => Promise<BoardRow[]>;
	layout: (trackerId: string) => Promise<BoardLayout>;
	reads: FocusReads;
	writes: (task: {
		key: string;
		version: number;
		actions: readonly LayoutAction[];
	}) => FocusWrites;
	projectName: (trackerId: string) => string | null;
	now: () => number;
};

export type QueueSection = FocusSection.Decide | FocusSection.Start;

// One option of the wait, 1-based `n`; the flags as on the Focus card (FocusChoice).
export type QueueChoice = {
	n: number;
	label: string;
	outcome: string;
	confirm: boolean;
	open: boolean;
	text: boolean;
};

// One wait of the queue: the contract a voice assistant or a script reads (ADR 0094). `id` changes when what is
// asked changes; `recommended` is a 0-based index into `choices`.
export type QueueItem = {
	id: string;
	key: string;
	title: string;
	project: string;
	section: QueueSection;
	waitingSince: number | null;
	waited: string;
	goal: string | null;
	done: string[];
	now: string | null;
	question: string;
	why: string | null;
	recommended: number | null;
	choices: QueueChoice[];
};

export type Queue = {
	items: QueueItem[];
	counts: { decide: number; start: number };
};
