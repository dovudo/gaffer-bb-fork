import { describe, expect, it } from "vitest";
import { cardQuestion, cardQuestionFull } from "./card-question.js";
import { isClamped, tooltipPlace } from "./tooltip.js";

const fits = {
	scrollWidth: 100,
	clientWidth: 100,
	scrollHeight: 32,
	clientHeight: 32,
};
const viewport = { width: 1000, height: 800 };
const tip = { width: 300, height: 80 };

describe("isClamped", () => {
	it("is false for a line that fits and is shown whole", () => {
		expect(isClamped(fits, "Принять результат?", "Принять результат?")).toBe(
			false,
		);
		expect(isClamped(fits, "Принять результат?")).toBe(false);
	});

	it("is true when the code cut the text", () => {
		expect(isClamped(fits, "Нужен ключ…", "Нужен ключ OpenRouter")).toBe(true);
	});

	it("ignores a difference in spaces only", () => {
		expect(isClamped(fits, "a b", " a\n b ")).toBe(false);
	});

	it("is true when CSS clamps the lines or truncates the width", () => {
		expect(isClamped({ ...fits, scrollHeight: 60 }, "x")).toBe(true);
		expect(isClamped({ ...fits, scrollWidth: 180 }, "x")).toBe(true);
	});

	it("does not count a pixel of rounding", () => {
		expect(isClamped({ ...fits, scrollHeight: 33 }, "x")).toBe(false);
	});

	it("knows nothing before layout but the code's own cut", () => {
		expect(isClamped(null, "x")).toBe(false);
		expect(isClamped(null, "x…", "xyz")).toBe(true);
	});
});

describe("tooltipPlace", () => {
	it("goes below the line, aligned with its left edge", () => {
		expect(
			tooltipPlace({ top: 100, bottom: 120, left: 50 }, tip, viewport),
		).toEqual({ side: "below", top: 126, left: 50 });
	});

	it("goes above a line near the bottom", () => {
		expect(
			tooltipPlace({ top: 740, bottom: 760, left: 50 }, tip, viewport),
		).toEqual({ side: "above", top: 654, left: 50 });
	});

	it("stays inside the right edge", () => {
		expect(
			tooltipPlace({ top: 100, bottom: 120, left: 900 }, tip, viewport).left,
		).toBe(692);
	});

	it("stays inside a viewport too small for it", () => {
		const place = tooltipPlace(
			{ top: 40, bottom: 60, left: 5 },
			{ width: 500, height: 300 },
			{ width: 390, height: 320 },
		);

		expect(place.left).toBe(8);
		expect(place.top).toBeGreaterThanOrEqual(8);
	});
});

describe("cardQuestionFull", () => {
	it("is the card's question uncut", () => {
		const text = `Нужен ключ OpenRouter ${"с подтверждённым лимитом ".repeat(8)}`;
		const row = {
			stage: "check",
			actions: [],
			ownerQuestion: { text, blocking: false },
		};

		expect(cardQuestion(row).endsWith("…")).toBe(true);
		expect(cardQuestionFull(row)).toBe(`❓ ${text.trim()}`);
		expect(isClamped(fits, cardQuestion(row), cardQuestionFull(row))).toBe(
			true,
		);
	});
});
