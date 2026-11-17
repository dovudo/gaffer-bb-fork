import type { BoardRow } from "../board/ui.js";
import { LaneId } from "./lane-table.js";

type Waiting = Pick<BoardRow, "blockedOn">;

// How many open tasks of a goal each key holds back: the tasks that cannot start until it is done.
export const holdsOf = (open: readonly Waiting[]): Map<string, number> => {
	const holds = new Map<string, number>();

	for (const row of open) {
		for (const key of row.blockedOn ?? []) {
			holds.set(key, (holds.get(key) ?? 0) + 1);
		}
	}

	return holds;
};

const waitsNote = (blockedOn: readonly string[]) => {
	const [first, ...rest] = blockedOn;

	if (first === undefined) {
		return null;
	}

	return rest.length > 0 ? `waits ${first} +${rest.length}` : `waits ${first}`;
};

// The short mark at the end of a goal's task row. A task that waits on a person says how much work it
// holds back, because clearing it moves the most; any other task says what it waits for.
export const goalNote = (
	lane: LaneId,
	row: Waiting & Pick<BoardRow, "key">,
	holds: ReadonlyMap<string, number>,
): string | null => {
	if (lane !== LaneId.NeedsYou) {
		return waitsNote(row.blockedOn ?? []);
	}

	const held = holds.get(row.key) ?? 0;

	return held > 0 ? `holds ${held}` : null;
};
