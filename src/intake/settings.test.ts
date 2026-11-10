import { describe, expect, it } from "vitest";
import { pickModel } from "../import/index.js";
import {
	DEFAULT_INTAKE_MODELS,
	INTAKE_SETTINGS,
	intakeModels,
} from "./settings.js";

describe("intake settings", () => {
	it("defaults to opus then sol, shown as one provider/model per line", () => {
		expect(intakeModels(undefined)).toEqual(DEFAULT_INTAKE_MODELS);
		expect(DEFAULT_INTAKE_MODELS.map((choice) => choice.model)).toEqual([
			"claude-opus-5-5",
			"gpt-6.1-sol",
		]);
		expect(INTAKE_SETTINGS.intakeModels.default).toBe(
			"claude-code/claude-opus-5-5\ncodex/gpt-6.1-sol",
		);
		expect(INTAKE_SETTINGS.intakeModels.type).toBe("string");
	});

	it("reads the order from the setting and falls back on nonsense", () => {
		expect(
			intakeModels("codex/gpt-6.1-sol\nclaude-code/claude-opus-5-5"),
		).toEqual([
			{ provider: "codex", model: "gpt-6.1-sol" },
			{ provider: "claude-code", model: "claude-opus-5-5" },
		]);
		expect(intakeModels("nonsense")).toEqual(DEFAULT_INTAKE_MODELS);
	});

	it("uses the first model whose provider offers it", async () => {
		const catalog = async (provider: string) => ({
			available: provider === "codex",
			loadError: null,
			models: provider === "codex" ? ["gpt-6.1-sol"] : [],
		});
		const picked = await pickModel(intakeModels(undefined), catalog);

		expect(picked).toMatchObject({
			ok: true,
			choice: { provider: "codex", model: "gpt-6.1-sol" },
		});
	});
});
