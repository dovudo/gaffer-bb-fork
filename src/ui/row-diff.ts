import type { KeyedRow, Point } from "./types.js";

export const mergeRows = <Row extends KeyedRow>(
	prev: Row[] | null,
	next: Row[],
) => {
	if (prev === null) {
		return next;
	}

	const before = new Map(prev.map((row) => [row.key, row]));
	const merged = next.map((row) => {
		const old = before.get(row.key);

		return old !== undefined &&
			old.version === row.version &&
			JSON.stringify(old) === JSON.stringify(row)
			? old
			: row;
	});
	const same =
		merged.length === prev.length &&
		merged.every((row, index) => row === prev[index]);

	return same ? prev : merged;
};

export const statusChanges = (
	prev: readonly KeyedRow[] | null,
	next: readonly KeyedRow[],
	pendingKeys: ReadonlySet<string>,
) => {
	if (prev === null) {
		return [];
	}

	const before = new Map(prev.map((row) => [row.key, row.status]));

	return next
		.filter(
			(row) =>
				before.has(row.key) &&
				before.get(row.key) !== row.status &&
				!pendingKeys.has(row.key),
		)
		.map((row) => row.key);
};

export const flipDeltas = (
	prev: ReadonlyMap<string, Point>,
	next: ReadonlyMap<string, Point>,
) => {
	const deltas = new Map<string, Point>();

	for (const [key, to] of next) {
		const from = prev.get(key);

		if (from === undefined) {
			continue;
		}

		const dx = from.x - to.x;
		const dy = from.y - to.y;

		if (dx !== 0 || dy !== 0) {
			deltas.set(key, { x: dx, y: dy });
		}
	}

	return deltas;
};
