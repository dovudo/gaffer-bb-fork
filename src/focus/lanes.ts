import type { BoardLayout, BoardRow } from "../board/ui.js";
import { laneOfStage, pageLayout } from "../ui/index.js";
import type { FocusSource } from "./types.js";

export type Lanes = {
	layoutOf: (row: BoardRow) => BoardLayout | null;
	laneOf: (row: BoardRow) => ReturnType<typeof laneOfStage>;
};

// Each row's lane in its own project's shown layout (pageLayout), so `queue` over every project and `decide` on
// one task read a task's section and ask alike.
export const lanesOf = async (
	source: FocusSource,
	rows: readonly BoardRow[],
): Promise<Lanes> => {
	const trackers = [...new Set(rows.map((row) => row.tracker))];
	const shown = await Promise.all(
		trackers.map(async (trackerId) => {
			const own = rows.filter((row) => row.tracker === trackerId);
			const layout = pageLayout(await source.layout(trackerId), null, own);
			const pair: [string, BoardLayout | null] = [trackerId, layout];

			return pair;
		}),
	);
	const layouts = new Map(shown);
	const layoutOf = (row: BoardRow) => layouts.get(row.tracker) ?? null;

	return {
		layoutOf,
		laneOf: (row) => {
			const layout = layoutOf(row);

			return layout ? laneOfStage(layout, row.stage) : undefined;
		},
	};
};
