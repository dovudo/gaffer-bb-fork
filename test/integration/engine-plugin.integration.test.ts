import { afterEach, describe, expect, it } from "vitest";
import { KANBAN } from "../../src/blocks/index.js";
import { enginePlugin } from "../../src/engine/index.js";
import { engineHost } from "../fakes/engine-host.js";
import { FROZEN_STAGES } from "../fixtures/kanban-frozen/index.js";

afterEach(() => {
	globalThis.gafferBbFlow = undefined;
});

describe("enginePlugin", () => {
	it("registers the kanban template's stages and effects", async () => {
		const { host, store, loadCore } = engineHost();
		const plugin = enginePlugin(host, store, loadCore);

		await plugin.load();
		const engine = await plugin.build();

		const internal = [
			"displace",
			"repin",
			"overBudget",
			"budgetResume",
			"block",
		];
		const withInternal = Object.fromEntries(
			Object.entries(FROZEN_STAGES).map(([stageId, stage]) => [
				stageId,
				{
					...stage,
					effects: [...stage.effects, ...internal, "enter", "machineResume"],
				},
			]),
		);

		expect(engine.flow.stages).toStrictEqual(withInternal);
		expect(Object.keys(engine.flow.stages)).toEqual(Object.keys(FROZEN_STAGES));
		expect(Object.keys(engine.flow.effects)).toEqual([
			...Object.keys(KANBAN),
			"enter",
			...internal,
			"machineResume",
		]);
	});
});
