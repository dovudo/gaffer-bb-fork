import { describe, expect, it } from "vitest";
import { ReviewMark } from "../board/ui.js";
import { markCells, recommendation, shortSha } from "./review-line.js";

const marks = {
	sha: "9b07d1e55",
	checks: ReviewMark.Passed,
	ai: ReviewMark.Passed,
	evaluator: ReviewMark.Passed,
	questions: ReviewMark.Passed,
	passed: 4,
	total: 4,
	blocking: 0,
	caveats: [],
};

describe("a Review card's marks and recommendation", () => {
	it("reads the four marks, the evaluator with its criteria", () => {
		expect(markCells(marks).map((item) => item.text)).toEqual([
			"Checks ✓",
			"AI review ✓",
			"Evaluator ✓ 4/4",
			"Questions ✓",
		]);
		expect(shortSha(marks.sha)).toBe("9b07d1e");
	});

	it("says not run for a mark the flow does not have", () => {
		const kanban = {
			...marks,
			ai: ReviewMark.NotRun,
			evaluator: ReviewMark.NotRun,
			total: 0,
			passed: 0,
		};

		expect(markCells(kanban).map((item) => item.text)).toEqual([
			"Checks ✓",
			"AI review не запускался",
			"Evaluator не запускался",
			"Questions ✓",
		]);
		expect(recommendation(kanban)).toBe("Рекомендация: принять");
	});

	it("recommends accepting, with the caveats when there are any", () => {
		expect(recommendation(marks)).toBe(
			"Рекомендация: принять — все 4 критериев с доказательствами",
		);
		expect(
			recommendation({ ...marks, caveats: ["ждут вашей проверки: c3"] }),
		).toBe("Рекомендация: принять с оговоркой: ждут вашей проверки: c3");
	});

	it("never recommends sending back: a hand-moved card names what to check", () => {
		const text = recommendation({
			...marks,
			ai: ReviewMark.Failed,
			questions: ReviewMark.Failed,
			blocking: 1,
		});

		expect(text).toBe("Проверьте сами: не пройдено — AI review, Questions");
		expect(text).not.toContain("вернуть");
	});
});
