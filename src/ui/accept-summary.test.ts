import { describe, expect, it } from "vitest";
import { type AcceptResult, AcceptState } from "./accept-all-run.js";
import {
	acceptCounts,
	applyLabel,
	progressLine,
	summaryLine,
} from "./accept-summary.js";

const done: AcceptResult = { state: AcceptState.Done };
const refused: AcceptResult = {
	state: AcceptState.Refused,
	reason: "Не та стадия.",
	raw: "x",
};

describe("the words around a run of «Принять все рекомендации»", () => {
	it("names the ticked rows on the one primary button", () => {
		expect(applyLabel(1)).toBe("Принять 1 рекомендацию");
		expect(applyLabel(3)).toBe("Принять 3 рекомендации");
		expect(applyLabel(7)).toBe("Принять 7 рекомендаций");
		expect(applyLabel(0)).toBe("Отметьте, что принять");
	});

	it("counts the row under way while it applies", () => {
		expect(progressLine(0, 7)).toBe("Применяю 1 из 7…");
		expect(progressLine(2, 7)).toBe("Применяю 3 из 7…");
		expect(progressLine(7, 7)).toBe("Применяю 7 из 7…");
	});

	it("sums the run up: applied, failed, and every row of the list not run skipped", () => {
		const counts = acceptCounts([done, done, done, done, done, refused], 8);

		expect(counts).toEqual({ applied: 5, failed: 1, skipped: 2 });
		expect(summaryLine(counts)).toBe("Применено 5, не удалось 1, пропущено 2");
		expect(acceptCounts([], 0)).toEqual({ applied: 0, failed: 0, skipped: 0 });
	});
});
