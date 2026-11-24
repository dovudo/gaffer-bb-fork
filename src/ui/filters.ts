import { Stage } from "../board/ui.js";
import { inReview, needsYou } from "./needs-you.js";
import { hasOpenQuestions } from "./questions.js";
import type { ActiveChip, FilterKind, FilterRow, Filters } from "./types.js";

export const NO_FILTERS: Filters = {
	text: "",
	priority: "",
	label: "",
	hideClosed: false,
	epic: null,
	projects: [],
	attention: false,
	questions: false,
	review: false,
};

// Hide closed tests the stage id, so a custom stage on its own column stays (ADR 0022).
const CLOSED: ReadonlySet<string> = new Set([Stage.Done, Stage.Canceled]);

export const applyFilters = <Row extends FilterRow>(
	rows: readonly Row[],
	filters: Filters,
) => {
	const text = filters.text.trim().toLowerCase();

	return rows.filter(
		(row) =>
			(!filters.hideClosed || !CLOSED.has(row.stage)) &&
			(!filters.attention || needsYou(row)) &&
			(!filters.questions || hasOpenQuestions(row)) &&
			(!filters.review || inReview(row)) &&
			(filters.projects.length === 0 ||
				row.tracker === undefined ||
				filters.projects.includes(row.tracker)) &&
			(filters.priority === "" || row.priority === filters.priority) &&
			(filters.label === "" || row.labels.includes(filters.label)) &&
			(filters.epic === null ||
				row.key === filters.epic ||
				row.epic === filters.epic) &&
			(text === "" ||
				row.key.toLowerCase().includes(text) ||
				row.title.toLowerCase().includes(text)),
	);
};

export const toggleFilter = (
	filters: Filters,
	kind: FilterKind,
	value = "",
): Filters => {
	if (kind === "hideClosed") {
		return { ...filters, hideClosed: !filters.hideClosed };
	}
	if (kind === "attention") {
		return { ...filters, attention: !filters.attention };
	}
	if (kind === "questions") {
		return { ...filters, questions: !filters.questions };
	}
	if (kind === "review") {
		return { ...filters, review: !filters.review };
	}
	if (kind === "project") {
		return {
			...filters,
			projects: filters.projects.includes(value)
				? filters.projects.filter((project) => project !== value)
				: [...filters.projects, value],
		};
	}
	if (kind === "epic") {
		return { ...filters, epic: filters.epic === value ? null : value };
	}

	return { ...filters, [kind]: filters[kind] === value ? "" : value };
};

export const activeChips = (filters: Filters) => {
	const chips: ActiveChip[] = [];

	if (filters.priority !== "") {
		chips.push({ kind: "priority", value: filters.priority });
	}
	if (filters.label !== "") {
		chips.push({ kind: "label", value: filters.label });
	}
	if (filters.epic !== null) {
		chips.push({ kind: "epic", value: filters.epic });
	}
	if (filters.hideClosed) {
		chips.push({ kind: "hideClosed", value: "" });
	}
	for (const project of filters.projects) {
		chips.push({ kind: "project", value: project });
	}
	if (filters.attention) {
		chips.push({ kind: "attention", value: "" });
	}
	if (filters.questions) {
		chips.push({ kind: "questions", value: "" });
	}
	if (filters.review) {
		chips.push({ kind: "review", value: "" });
	}

	return chips;
};

export const clearFilters = () => NO_FILTERS;
