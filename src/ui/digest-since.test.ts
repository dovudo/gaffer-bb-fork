import { describe, expect, it } from "vitest";
import { sinceLabel } from "./digest-since.js";

describe("the moment «Сводка» counts from (ADR 0074)", () => {
	const now = new Date(2026, 10, 20, 10, 0).getTime();

	it("says today, yesterday or the date, with the local time", () => {
		expect(sinceLabel(new Date(2026, 10, 20, 8, 5).getTime(), now)).toBe(
			"сегодня 08:05",
		);
		expect(sinceLabel(new Date(2026, 10, 19, 21, 30).getTime(), now)).toBe(
			"вчера 21:30",
		);
		expect(sinceLabel(new Date(2026, 10, 3, 7, 0).getTime(), now)).toBe(
			"03.11 07:00",
		);
	});
});
