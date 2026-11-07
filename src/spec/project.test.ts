import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { Tone } from "../flow/index.js";
import { compositionOf, stagesOf } from "./project.js";
import { minimalSpec } from "./test-spec.js";
import type { FlowSpec } from "./types.js";

const spec: FlowSpec = {
	...minimalSpec(),
	stages: {
		needs_human: { actions: [] },
		todo: { onEnter: "note", actions: ["go"] },
	},
	effects: {
		go: {
			block: BlockKind.Goto,
			params: { stage: "needs_human" },
			label: "Go",
			tone: Tone.Primary,
		},
		note: { block: BlockKind.Notify, params: { body: "hi" }, label: "Note" },
	},
};

describe("stagesOf", () => {
	it("keeps onEnter and the actions, in spec order", () => {
		const stages = stagesOf(spec);

		expect(stages).toStrictEqual({
			needs_human: { effects: [] },
			todo: { onEnter: "note", effects: ["go"] },
		});
		expect(Object.keys(stages)).toEqual(Object.keys(spec.stages));
	});
});

describe("compositionOf", () => {
	it("strips labels and tones, in spec order", () => {
		const composition = compositionOf(spec);

		expect(composition).toStrictEqual({
			go: { block: BlockKind.Goto, params: { stage: "needs_human" } },
			note: { block: BlockKind.Notify, params: { body: "hi" } },
		});
		expect(Object.keys(composition)).toEqual(Object.keys(spec.effects));
	});
});
