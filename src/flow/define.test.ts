import type { Effect, Flow } from "gaffer";
import { afterEach, describe, expect, it } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { defineFlow } from "./define.js";
import { EffectName, FLOW_NAME } from "./types.js";
import type { BoardData } from "./types-data.js";

// A local stage table; its shape is all defineFlow sees.
const STAGES = {
	backlog: { effects: [EffectName.Plan, EffectName.Start] },
	review: { effects: [EffectName.Approve, EffectName.Rework] },
	merging: { onEnter: EffectName.Merge, effects: [] },
};

afterEach(() => {
	globalThis.gafferBbFlow = undefined;
});

const effectsOf = (marker: string) => {
	const effects: Record<string, Effect<BoardData>> = {};

	for (const name of Object.values(EffectName)) {
		effects[name] = { run: async () => ({ goto: marker }) };
	}

	return effects;
};

describe("defineFlow", () => {
	it("registers the flow once and runs the newest load's effects", async () => {
		let registered = 0;
		const flow = <Data>(definition: Flow<Data>) => {
			registered += 1;

			return definition;
		};
		const first = defineFlow({ flow }, STAGES, effectsOf("first"));
		const second = defineFlow({ flow }, {}, effectsOf("second"));

		expect(registered).toBe(1);
		expect(second).toBe(first);
		expect(first.name).toBe(FLOW_NAME);
		expect(first.stages).toStrictEqual(STAGES);
		expect(first.stages).not.toBe(STAGES);

		const effect = first.effects[EffectName.Plan];
		const result = await effect?.run(fakeContext({ taskId: "t" }));
		expect(result).toEqual({ goto: "second" });
	});

	it("refreshes the registered definition in place on a later call", async () => {
		const flow = <Data>(definition: Flow<Data>) => definition;
		const first = defineFlow({ flow }, STAGES, effectsOf("first"));
		const stages = first.stages;
		const extra = { review: { effects: [EffectName.Plan] }, extra: {} };
		const second = defineFlow({ flow }, extra, {
			...effectsOf("second"),
			added: { run: async () => ({ goto: "added" }) },
		});

		expect(second).toBe(first);
		expect(first.stages).toBe(stages);
		expect(first.stages.extra).toEqual({});
		expect(first.stages.review).toEqual({ effects: [EffectName.Plan] });
		expect(first.stages.backlog).toEqual(STAGES.backlog);
		expect(STAGES.review.effects).not.toEqual([EffectName.Plan]);
		expect(
			await first.effects.added?.run(fakeContext({ taskId: "t" })),
		).toEqual({ goto: "added" });
	});
});
