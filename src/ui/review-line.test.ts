import { describe, expect, it } from "vitest";
import { ReviewMark } from "../board/ui.js";
import {
	checkLine,
	markCells,
	recommendation,
	shortSha,
} from "./review-line.js";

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
	shown: ["прогон команды: c1, c2", "осмотр: c3, c4"],
	unchecked: ["живой прогон на настоящей модели"],
	steps: 3,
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

	it("grounds «принять» in what was shown and names what was not checked on the real system", () => {
		expect(recommendation(marks)).toBe(
			"Рекомендация: принять — показано: прогон команды: c1, c2; осмотр: c3, c4. Не проверено на живой системе: живой прогон на настоящей модели.",
		);
		expect(recommendation({ ...marks, unchecked: [] })).toBe(
			"Рекомендация: принять — показано: прогон команды: c1, c2; осмотр: c3, c4.",
		);
		expect(recommendation({ ...marks, unchecked: null })).toContain(
			"Что не проверено на живой системе, evaluator не указал.",
		);
	});

	it("puts the caveats first", () => {
		expect(
			recommendation({ ...marks, caveats: ["ждут вашей проверки: c3"] }),
		).toMatch(
			/^Рекомендация: принять с оговоркой: ждут вашей проверки: c3 — показано/,
		);
	});

	it("says not run for a mark the flow does not have, and what that leaves to the owner", () => {
		const kanban = {
			...marks,
			ai: ReviewMark.NotRun,
			evaluator: ReviewMark.NotRun,
			total: 0,
			passed: 0,
			shown: [],
			unchecked: null,
		};

		expect(markCells(kanban).map((item) => item.text)).toEqual([
			"Checks ✓",
			"AI review не запускался",
			"Evaluator не запускался",
			"Questions ✓",
		]);
		expect(recommendation(kanban)).toBe(
			"Рекомендация: принять — проверки зелёные; evaluator в этом потоке не запускался, критерии смотрите сами.",
		);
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

	it("words the hand check of the packet", () => {
		expect(checkLine(1)).toBe("Проверить: 1 шаг, ~2 мин");
		expect(checkLine(3)).toBe("Проверить: 3 шага, ~6 мин");
		expect(checkLine(5)).toBe("Проверить: 5 шагов, ~10 мин");
		expect(checkLine(0)).toBeNull();
	});
});
