// The order inside each Focus section (ADR 0093, 0094): decisions and start questions longest-waiting first, priority
// only between equal waits; agents at work longest-running first.
import { type FocusRow, FocusSection } from "./focus-section.js";
import { PRIORITIES } from "./priorities.js";

export type OrderRow = FocusRow & {
	key: string;
	priority: string;
	// Since when the task waits where it is; null or absent without a record.
	waitingSince?: number | null | undefined;
};

const compare = (left: number, right: number) =>
	left < right ? -1 : left > right ? 1 : 0;

const RANKED: readonly string[] = PRIORITIES;

const rank = (priority: string) => {
	const at = RANKED.indexOf(priority);

	return at === -1 ? RANKED.length : at;
};

// A row without a record counts as the newest.
const since = (row: OrderRow) => row.waitingSince ?? Number.POSITIVE_INFINITY;

const byWait = (left: OrderRow, right: OrderRow) =>
	compare(since(left), since(right));

const byPriority = (left: OrderRow, right: OrderRow) =>
	compare(rank(left.priority), rank(right.priority));

const byKey = (left: OrderRow, right: OrderRow) =>
	left.key.localeCompare(right.key);

export const FOCUS_ORDER: Readonly<
	Record<FocusSection, (left: OrderRow, right: OrderRow) => number>
> = {
	[FocusSection.Decide]: (left, right) =>
		byWait(left, right) || byPriority(left, right) || byKey(left, right),
	[FocusSection.Start]: (left, right) =>
		byWait(left, right) || byPriority(left, right) || byKey(left, right),
	[FocusSection.Running]: (left, right) =>
		byWait(left, right) || byKey(left, right),
};
