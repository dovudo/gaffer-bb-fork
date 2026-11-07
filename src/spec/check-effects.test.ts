import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { checkEffects } from "./check-effects.js";
import { goto, linesOf, minimalSpec, withEffects } from "./test-spec.js";
import type { FlowSpec } from "./types.js";

const lines = (spec: FlowSpec) => linesOf(checkEffects(spec));

describe("checkEffects", () => {
	it("accepts a stageless notify", () => {
		const note = {
			block: BlockKind.Notify,
			params: { body: "hi" },
			label: "N",
		};

		expect(checkEffects(withEffects({ go: goto("todo"), note }))).toEqual([]);
	});

	it("counts an effect used only by onEnter as used", () => {
		const spec: FlowSpec = {
			...withEffects({ go: goto("todo") }),
			stages: {
				todo: { onEnter: "go", actions: [] },
				needs_human: { actions: [] },
			},
		};

		expect(checkEffects(spec)).toEqual([]);
	});

	it("rejects an unused effect before its params", () => {
		const spec = {
			...minimalSpec(),
			effects: { ...minimalSpec().effects, idle: goto("nowhere") },
		};

		expect(lines(spec)).toEqual([
			"effects.idle: not used by any stage",
			'effects.idle.params.stage: unknown stage "nowhere"',
		]);
	});
});
