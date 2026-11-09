import { describe, expect, it } from "vitest";
import {
	DEFAULT_PLANNER_MODELS,
	plannerMaxTasks,
	plannerModels,
} from "./settings.js";

describe("planner settings", () => {
	it("defaults to opus then sol and 15 tasks", () => {
		expect(plannerModels(undefined)).toEqual(DEFAULT_PLANNER_MODELS);
		expect(DEFAULT_PLANNER_MODELS.map((choice) => choice.model)).toEqual([
			"claude-opus-5-5",
			"gpt-6.1-sol",
		]);
		expect(plannerMaxTasks(undefined)).toBe(15);
	});

	it("reads the order from the setting and rejects nonsense limits", () => {
		expect(
			plannerModels("codex/gpt-6.1-sol\nclaude-code/claude-opus-5-5"),
		).toEqual([
			{ provider: "codex", model: "gpt-6.1-sol" },
			{ provider: "claude-code", model: "claude-opus-5-5" },
		]);
		expect(plannerMaxTasks(7)).toBe(7);
		expect([0, -1, 2.5, 1000].map(plannerMaxTasks)).toEqual([15, 15, 15, 15]);
	});
});
