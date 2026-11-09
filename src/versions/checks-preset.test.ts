import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { presetIssues } from "./checks-preset.js";

const withPreset = (block: BlockKind, preset: unknown) => {
	const spec = structuredClone(KANBAN_SPEC);

	spec.effects.build = {
		block,
		params: block === BlockKind.Build ? { finished: "verifying", preset } : {},
		label: "Build",
	};

	return spec;
};

describe("presetIssues", () => {
	it("passes a flow whose stage presets exist and one that names none", () => {
		expect(presetIssues(KANBAN_SPEC, () => false)).toEqual([]);
		expect(
			presetIssues(
				withPreset(BlockKind.Build, "sonnet"),
				(n) => n === "sonnet",
			),
		).toEqual([]);
	});

	it("names the effect and the missing preset", () => {
		expect(
			presetIssues(withPreset(BlockKind.Build, "ghost"), () => false),
		).toEqual([
			'effects.build.params.preset: preset "ghost" not found; create it with bb gaffer-bb preset create',
		]);
	});
});
