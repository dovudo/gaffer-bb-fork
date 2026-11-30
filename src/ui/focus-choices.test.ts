import { describe, expect, it } from "vitest";
import { ReviewMark } from "../board/ui.js";
import { briefAcceptRow } from "./accept-all.js";
import { KANBAN_PARKED, KANBAN_REVIEW, TPG2, TPG3 } from "./accept-fixtures.js";
import type { AcceptHarm } from "./accept-harm.js";
import { AcceptLook } from "./accept-look.js";
import { decisionBrief } from "./decision-brief.js";
import { OPS_CHECK, TPOPS8 } from "./decision-fixtures.js";
import { acceptAsk, briefAsk } from "./focus-choices.js";
import { reviewAsk } from "./focus-review.js";

const task = { key: "TPG-2", title: "Защита от дублей" };

describe("acceptAsk", () => {
	it("keeps the brief's options and its recommendation, a merge asking a second press", () => {
		const ask = acceptAsk(
			briefAcceptRow(task, TPG2, KANBAN_REVIEW),
			"Так быстрее всего.",
		);

		expect(ask.question).toBe(TPG2.question);
		expect(ask.choices.map((item) => item.label)).toEqual([
			"Доработать недостающие проверки",
			"Принять как есть",
		]);
		expect(ask.recommended).toBe(0);
		expect(ask.why).toBe("Так быстрее всего.");
		expect(ask.choices[1]?.confirm).toBe(true);
		expect(ask.choices[0]?.open).toBe(false);
	});

	it("sends an option only the task panel runs to the panel", () => {
		const ask = acceptAsk(briefAcceptRow(task, TPG3, []), null);

		expect(ask.choices.every((item) => item.open && !item.confirm)).toBe(true);
	});

	it("says why the owner decides a budget stop himself", () => {
		const row = briefAcceptRow(task, TPG3, KANBAN_PARKED);
		const ask = acceptAsk({ ...row, gate: AcceptLook.Budget }, null);

		expect(ask.choices[0]?.confirm).toBe(true);
		expect(ask.choices[0]?.outcome).toMatch(/бюджет/);
	});

	it("asks a second press for an option the guard calls harmful, and keeps one that needs text", () => {
		const row = briefAcceptRow(task, TPG3, KANBAN_PARKED);
		const [first] = row.options;
		const harm: AcceptHarm = AcceptLook.Merge;
		const harmful = {
			...row,
			gate: null,
			options: first
				? [
						{
							...first,
							open: false,
							confirm: false,
							harm,
							text: true,
						},
					]
				: [],
		};
		const ask = acceptAsk(harmful, null);

		expect(ask.choices[0]?.confirm).toBe(true);
		expect(ask.choices[0]?.outcome).toMatch(/сливает/);
		expect(ask.choices[0]?.text).toBe(true);
	});
});

describe("briefAsk", () => {
	it("reads the decision card's options with their consequences and marks an action that takes text", () => {
		const brief = decisionBrief(TPOPS8);
		const ask = briefAsk(brief, OPS_CHECK);

		expect(ask.question).toBe(brief.question);
		expect(ask.choices.map((item) => item.label)).toEqual(
			brief.options.map((item) => item.label),
		);
		expect(ask.choices.map((item) => item.outcome)).toEqual(
			brief.options.map((item) => item.consequence),
		);
		expect(ask.recommended).toBe(
			brief.recommendedId === null
				? null
				: brief.options.findIndex((item) => item.id === brief.recommendedId),
		);
	});
});

describe("reviewAsk", () => {
	const marks = {
		sha: "abc1234",
		checks: ReviewMark.Passed,
		ai: ReviewMark.Passed,
		evaluator: ReviewMark.Passed,
		questions: ReviewMark.Passed,
		passed: 3,
		total: 3,
		blocking: 0,
		caveats: [],
		shown: ["прогон команды: c1"],
		unchecked: [],
		steps: 2,
	};
	const review = { accept: "approve", back: "rework", plan: false, marks };

	it("recommends «Принять» when every mark passed, with the grounded recommendation", () => {
		const ask = reviewAsk(review);

		expect(ask.recommended).toBe(0);
		expect(ask.why).toMatch(/^Рекомендация: принять/);
		expect(ask.choices[1]?.text).toBe(true);
	});

	it("asks a second press for an accept that merges or closes the task, not for one that only moves it on", () => {
		expect(reviewAsk(review).choices[0]).toMatchObject({
			confirm: true,
			outcome: "Ветка задачи вливается в основную; это не отменить.",
		});
		expect(reviewAsk({ ...review, accept: "accept" }).choices[0]?.confirm).toBe(
			true,
		);
		expect(reviewAsk({ ...review, accept: "toPr" }).choices[0]?.confirm).toBe(
			false,
		);
	});

	it("recommends nothing when a mark failed or there are no marks", () => {
		const failed = { ...marks, checks: ReviewMark.Failed };

		expect(reviewAsk({ ...review, marks: failed }).recommended).toBe(null);
		expect(reviewAsk({ ...review, plan: true, marks: null })).toMatchObject({
			question: "Принять план?",
			recommended: null,
			why: null,
		});
	});
});
