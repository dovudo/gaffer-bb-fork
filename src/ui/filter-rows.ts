import type { BoardRow } from "../board/ui.js";
import type { Filters } from "./types.js";

export const isFiltered = (filters: Filters) =>
	filters.text !== "" ||
	filters.priority !== "" ||
	filters.label !== "" ||
	filters.epic !== null ||
	filters.hideClosed ||
	filters.projects.length > 0 ||
	filters.attention ||
	filters.questions ||
	filters.review;

export const labelsOf = (rows: readonly BoardRow[] | null) =>
	[...new Set((rows ?? []).flatMap((row) => row.labels))].sort();

export const newestFirst = (rows: readonly BoardRow[]) =>
	[...rows].sort((a, b) => b.createdAt - a.createdAt || b.number - a.number);
