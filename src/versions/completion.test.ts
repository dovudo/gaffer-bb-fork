import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { goto } from "../spec/test-spec.js";
import { completionOf } from "./completion.js";

const renamed = {
	...KANBAN_SPEC,
	stages: {
		...KANBAN_SPEC.stages,
		coding: { onEnter: "code", actions: ["coded", "cancel"] },
	},
	effects: {
		...KANBAN_SPEC.effects,
		code: {
			block: BlockKind.Build,
			params: { finished: "review" },
			label: "Code",
		},
		coded: { ...goto("review"), label: "Coded" },
	},
};

describe("completionOf", () => {
	it("is built for KANBAN's building stage", () => {
		expect(completionOf(KANBAN_SPEC, "building")).toBe("built");
	});

	it("follows a renamed build stage and completing action", () => {
		expect(completionOf(renamed, "coding")).toBe("coded");
	});

	it("is undefined for a stage without a build onEnter or without a goto to its finished stage", () => {
		const unfinished = {
			...renamed,
			stages: { ...renamed.stages, coding: { onEnter: "code", actions: [] } },
		};

		expect(completionOf(KANBAN_SPEC, "verifying")).toBeUndefined();
		expect(completionOf(KANBAN_SPEC, "backlog")).toBeUndefined();
		expect(completionOf(KANBAN_SPEC, "missing")).toBeUndefined();
		expect(completionOf(unfinished, "coding")).toBeUndefined();
	});
});
