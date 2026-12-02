import { describe, expect, it } from "vitest";
import { stageChoice } from "./task-preset.js";

describe("stageChoice", () => {
	it("keeps the stage's preset and model when the task has none", () => {
		expect(stageChoice(null, { preset: "opus", model: "m" })).toEqual({
			preset: "opus",
			model: "m",
		});
		expect(stageChoice(null, {})).toEqual({});
	});

	it("runs on the task's own preset, over the stage's, without the stage's model", () => {
		expect(stageChoice("haiku", { preset: "opus", model: "m" })).toEqual({
			preset: "haiku",
		});
		expect(stageChoice("haiku", {})).toEqual({ preset: "haiku" });
	});
});
