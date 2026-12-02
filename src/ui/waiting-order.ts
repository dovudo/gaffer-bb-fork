// The order of the Needs you lane (ADR 0094): the task that has waited longest on top, so the owner works the
// queue from its oldest end, as Focus does; a row without a record of its wait after them, oldest created first.
type WaitRow = {
	waitingSince?: number | null | undefined;
	createdAt: number;
	number: number;
};

const sinceOf = (row: WaitRow) => row.waitingSince ?? Number.POSITIVE_INFINITY;

export const oldestWaitingFirst = <Row extends WaitRow>(
	rows: readonly Row[],
): Row[] =>
	[...rows].sort(
		(left, right) =>
			sinceOf(left) - sinceOf(right) ||
			left.createdAt - right.createdAt ||
			left.number - right.number,
	);
