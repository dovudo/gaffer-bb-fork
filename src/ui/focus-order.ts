// The three sections of the Focus view, each in its order (ADR 0091), and where the selection goes after a row
// is settled.
import { FOCUS_ORDER, type OrderRow } from "./focus-compare.js";
import { FocusSection, focusSectionOf } from "./focus-section.js";
import type { LaneId } from "./lane-table.js";

export type FocusGroups<Row> = Record<FocusSection, Row[]>;

export const focusGroups = <Row extends OrderRow>(
	rows: readonly Row[],
	laneOf: (row: Row) => LaneId | undefined,
): FocusGroups<Row> => {
	const groups: FocusGroups<Row> = {
		[FocusSection.Decide]: [],
		[FocusSection.Start]: [],
		[FocusSection.Running]: [],
	};

	for (const row of rows) {
		const section = focusSectionOf(row, laneOf(row));

		if (section !== null) {
			groups[section].push(row);
		}
	}

	for (const section of Object.values(FocusSection)) {
		groups[section].sort(FOCUS_ORDER[section]);
	}

	return groups;
};

// The row selected after `key` was settled: the next one, else the one before, else none.
export const nextAfter = (keys: readonly string[], key: string) => {
	const at = keys.indexOf(key);

	if (at === -1) {
		return keys[0] ?? null;
	}

	return keys[at + 1] ?? keys[at - 1] ?? null;
};

// The selection shown: the chosen row while it is in the queue, else the first.
export const shownSelection = (
	keys: readonly string[],
	chosen: string | null,
) => (chosen !== null && keys.includes(chosen) ? chosen : (keys[0] ?? null));
