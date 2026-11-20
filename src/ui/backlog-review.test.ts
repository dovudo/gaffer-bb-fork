import { describe, expect, it } from "vitest";
import { backlogTitle, reviewRunLine, verdictLabel } from "./backlog-review.js";

describe("backlog review texts", () => {
	it.each([
		[1, "Бэклог: 1 задача выглядит устаревшей"],
		[3, "Бэклог: 3 задачи выглядят устаревшими"],
		[11, "Бэклог: 11 задач выглядят устаревшими"],
		[21, "Бэклог: 21 задача выглядит устаревшей"],
	])("titles %i", (count, title) => {
		expect(backlogTitle(count)).toBe(title);
	});

	it("names the task a duplicate repeats", () => {
		expect(verdictLabel("duplicate", "TP-12")).toBe("повтор TP-12");
		expect(verdictLabel("done-elsewhere", null)).toBe("уже сделано");
	});

	it("says what the button did", () => {
		expect(reviewRunLine({ started: 2, running: true })).toContain("2 проекта");
		expect(reviewRunLine({ started: 0, running: true })).toBe(
			"Проверка уже идёт",
		);
		expect(reviewRunLine({ started: 0, running: false })).toContain(
			"нет задач",
		);
	});
});
