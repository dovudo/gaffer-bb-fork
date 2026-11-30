import type { BoardRow } from "../board/ui.js";
import { FocusSection, focusSectionOf } from "../ui/index.js";
import { decideEntry, startEntry, type WaitEntry } from "./entry.js";
import { lanesOf } from "./lanes.js";
import type { FocusSource } from "./types.js";

// The task's board row in its project, and its wait as `queue` lists it: null when it waits for nobody now.
export const findWait = async (
	source: FocusSource,
	task: { key: string; projectId: string },
): Promise<{ row: BoardRow | null; entry: WaitEntry | null }> => {
	const rows = await source.rows(task.projectId);
	const row = rows.find((item) => item.key === task.key) ?? null;

	if (!row) {
		return { row, entry: null };
	}

	const lanes = await lanesOf(source, rows);
	const section = focusSectionOf(row, lanes.laneOf(row));

	if (section === FocusSection.Start) {
		return { row, entry: startEntry(source, row) };
	}

	return section === FocusSection.Decide
		? { row, entry: await decideEntry(source, lanes.layoutOf(row), row) }
		: { row, entry: null };
};
