import type { AcceptItem, BulkPick } from "./types.js";

// The tasks the dialog runs by itself and the ones it leaves to the owner.
export const splitItems = (items: readonly AcceptItem[]) => ({
	ready: items.filter((item) => item.hold === null),
	held: items.filter((item) => item.hold !== null),
});

// What «Да, применить» runs: the recommended option of every task the guard lets through, and nothing else.
export const picksOf = (items: readonly AcceptItem[]): BulkPick[] =>
	items.flatMap((item) =>
		item.hold === null ? [{ loaded: item, index: item.row.recommended }] : [],
	);
