import { describe, expect, it } from "vitest";
import { Column } from "../board/ui.js";
import { isFiltered } from "./filter-rows.js";
import {
	activeChips,
	applyFilters,
	clearFilters,
	NO_FILTERS,
	toggleFilter,
} from "./filters.js";
import {
	askedBy,
	canSendAnswer,
	deliveryNote,
	hasOpenQuestions,
	type QuestionItem,
	questionCount,
	questionsTitle,
	splitQuestions,
} from "./questions.js";

const row = (key: string, openQuestions?: number) => ({
	key,
	title: key,
	column: Column.Todo,
	stage: "working",
	attention: false,
	priority: "none",
	labels: [],
	...(openQuestions === undefined ? {} : { openQuestions }),
});

const item = (over: Partial<QuestionItem> = {}): QuestionItem => ({
	id: 1,
	question: "q",
	blocking: false,
	answer: null,
	askedAt: 1000,
	answeredAt: null,
	source: "builder",
	...over,
});

describe("the Questions filter", () => {
	const rows = [row("A-1", 2), row("A-2", 0), row("A-3"), row("A-4", 1)];

	it("shows only the cards with an open question, and treats a missing count as none", () => {
		expect(
			applyFilters(rows, { ...NO_FILTERS, questions: true }).map((r) => r.key),
		).toEqual(["A-1", "A-4"]);
		expect(applyFilters(rows, NO_FILTERS)).toHaveLength(4);
	});

	it("toggles, shows as a chip, counts as a filter and clears", () => {
		const on = toggleFilter(NO_FILTERS, "questions");

		expect(on.questions).toBe(true);
		expect(on.attention).toBe(false);
		expect(toggleFilter(on, "questions").questions).toBe(false);
		expect(activeChips(on)).toEqual([{ kind: "questions", value: "" }]);
		expect(isFiltered(on)).toBe(true);
		expect(isFiltered(NO_FILTERS)).toBe(false);
		expect(clearFilters().questions).toBe(false);
	});

	it("works together with the Needs you filter", () => {
		const both = [
			{ ...row("A-1", 1), attention: true },
			{ ...row("A-2", 1), attention: false },
			{ ...row("A-3", 0), attention: true },
		];

		expect(
			applyFilters(both, {
				...NO_FILTERS,
				questions: true,
				attention: true,
			}).map((r) => r.key),
		).toEqual(["A-1"]);
	});
});

describe("counts", () => {
	it("adds up the open questions over the rows; a missing field counts as zero", () => {
		expect(
			questionCount([{ openQuestions: 2 }, {}, { openQuestions: 1 }]),
		).toBe(3);
		expect(questionCount([])).toBe(0);
		expect(hasOpenQuestions({})).toBe(false);
		expect(hasOpenQuestions({ openQuestions: 1 })).toBe(true);
	});

	it("titles the section with the number of open questions only", () => {
		expect(questionsTitle([])).toBe("Questions");
		expect(questionsTitle([item({ answer: "a", answeredAt: 5 })])).toBe(
			"Questions",
		);
		expect(
			questionsTitle([item(), item({ id: 2 }), item({ id: 3, answer: "a" })]),
		).toBe("Questions (2)");
	});
});

describe("the list", () => {
	it("puts open questions first, the oldest on top, and answered ones apart, the newest answer first", () => {
		const list = [
			item({ id: 1, askedAt: 300 }),
			item({ id: 2, askedAt: 100 }),
			item({ id: 3, askedAt: 200, answer: "a", answeredAt: 900 }),
			item({ id: 4, askedAt: 50, answer: "b", answeredAt: 950 }),
		];
		const { open, answered } = splitQuestions(list);

		expect(open.map((q) => q.id)).toEqual([2, 1]);
		expect(answered.map((q) => q.id)).toEqual([4, 3]);
		expect(list.map((q) => q.id)).toEqual([1, 2, 3, 4]);
	});

	it("names who asked", () => {
		expect(askedBy({ source: "evaluator" })).toBe("Evaluator");
		expect(askedBy({ source: "builder" })).toBe("Agent");
	});
});

describe("sending an answer", () => {
	it("is allowed for a non-blank text and not while sending", () => {
		expect(canSendAnswer("eu-west", false)).toBe(true);
		expect(canSendAnswer("   ", false)).toBe(false);
		expect(canSendAnswer("", false)).toBe(false);
		expect(canSendAnswer("eu-west", true)).toBe(false);
	});

	it("tells where the answer went", () => {
		expect(deliveryNote("live", null)).toBe("Sent to the agent's thread.");
		expect(deliveryNote("resumed", null)).toBe("Sent; the task goes on.");
		expect(deliveryNote("next_round", null)).toContain("next round");
		expect(deliveryNote("next_round", "the engine is starting")).toContain(
			"the engine is starting",
		);
	});
});
