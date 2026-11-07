import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { buildIssues } from "./checks-build.js";

const copy = (): FlowSpec => structuredClone(KANBAN_SPEC);

describe("buildIssues", () => {
	it("passes KANBAN", () => {
		expect(buildIssues(KANBAN_SPEC)).toEqual([]);
	});

	it("refuses a build block as an action", () => {
		const spec = copy();
		spec.stages.review?.actions.push("build");

		expect(buildIssues(spec)).toEqual([
			"stages.review.actions: build is a build block, which runs only as an onEnter",
		]);
	});

	it("refuses a build onEnter without a goto to its finished stage", () => {
		const spec = copy();
		spec.effects.build = {
			block: BlockKind.Build,
			params: { finished: "review" },
			label: "Build",
		};

		expect(buildIssues(spec)).toEqual([
			"stages.building: build onEnter build needs an action that is a goto to its finished stage",
		]);
	});
});
