import type { BoardLayout } from "../board/ui.js";
import { acceptsDrop } from "./layout-drop.js";
import type { DropRow } from "./types-layout.js";

const joined = (titles: string[]) =>
	titles.length < 2
		? titles.join("")
		: `${titles.slice(0, -1).join(", ")} or ${titles.at(-1)}`;

// Where the task may go instead: the titles of the columns that take it, in layout order.
export const dropInstead = (
	layout: BoardLayout,
	from: string,
	row: DropRow,
) => {
	const titles = layout.columns
		.filter((column) => acceptsDrop(layout, from, column.stage, row))
		.map((column) => column.title);

	return titles.length > 0
		? `drop into ${joined(titles)}.`
		: "no column accepts this task.";
};
