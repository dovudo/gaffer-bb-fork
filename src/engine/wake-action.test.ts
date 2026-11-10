import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { minimalSpec } from "../spec/test-spec.js";
import { wakeActionOf } from "./wake-action.js";

const specOf = (stage: string, block: BlockKind): FlowSpec => ({
	...minimalSpec(),
	stages: { [stage]: { actions: ["later", "stop"] } },
	effects: {
		later: { block, params: { stage: "todo" }, label: "Later" },
		stop: { block: BlockKind.Goto, params: { stage: "todo" }, label: "Stop" },
	},
});

describe("wakeActionOf", () => {
	it("finds the action by its block, whatever the action and the stage are called", () => {
		expect(wakeActionOf(specOf("sleeping", BlockKind.Wake), "sleeping")).toBe(
			"later",
		);
	});

	it("does not take a stage for a waiting one because of its name or its goto", () => {
		expect(
			wakeActionOf(specOf("waiting", BlockKind.Goto), "waiting"),
		).toBeUndefined();
	});

	it("finds nothing in an unknown stage or in the kanban spec", () => {
		expect(
			wakeActionOf(specOf("sleeping", BlockKind.Wake), "constructor"),
		).toBeUndefined();
		expect(wakeActionOf(KANBAN_SPEC, "waiting")).toBeUndefined();
	});
});
