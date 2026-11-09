import { describe, expect, it } from "vitest";
import type { BoardData } from "../flow/index.js";
import { leaveMarks } from "./results.js";

const stopped: BoardData = {
	taskId: "t1",
	reason: "Превышен бюджет токенов: 6000 из 5000",
	budgetStage: "building",
	effectError: { effect: "gate", message: "boom" },
};

describe("leaveMarks", () => {
	it("a goto out of the stop drops the budget stop and the failed-effect mark", () => {
		const result = leaveMarks({ goto: "review" }, stopped);

		expect(result.goto).toBe("review");
		expect(result.data?.(stopped)).toEqual({
			taskId: "t1",
			reason: "Превышен бюджет токенов: 6000 из 5000",
		});
	});

	it("keeps the effect's own data change, applied after the marks went", () => {
		const result = leaveMarks(
			{ goto: "building", data: (latest) => ({ ...latest, reason: null }) },
			stopped,
		);

		expect(result.data?.(stopped)).toEqual({ taskId: "t1", reason: null });
	});

	it("leaves a result that stays or parks as it is", () => {
		const stay = { data: (latest: BoardData) => latest };
		const park = { goto: "needs_human" };

		expect(leaveMarks(stay, stopped)).toBe(stay);
		expect(leaveMarks(park, stopped)).toBe(park);
	});

	it("leaves a task without marks alone", () => {
		const result = { goto: "review" };

		expect(leaveMarks(result, { taskId: "t1" })).toBe(result);
	});
});
