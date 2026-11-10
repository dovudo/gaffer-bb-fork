import type { BoardRow, Priority } from "../board/ui.js";
import { needsYou } from "./needs-you.js";
import { PRIORITIES } from "./priorities.js";

const rank = (priority: Priority) => PRIORITIES.indexOf(priority);

// The rows of one list lane: cards that wait on a person first, then by priority (urgent first), then the
// most recently updated, then the newest number so the order is stable.
export const listOrder = (rows: readonly BoardRow[]): BoardRow[] =>
	[...rows].sort(
		(a, b) =>
			Number(needsYou(b)) - Number(needsYou(a)) ||
			rank(a.priority) - rank(b.priority) ||
			b.updatedAt - a.updatedAt ||
			b.number - a.number,
	);
