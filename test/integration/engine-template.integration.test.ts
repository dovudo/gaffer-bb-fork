import { afterEach, describe, expect, it, vi } from "vitest";
import { enginePlugin } from "../../src/engine/index.js";
import { KANBAN_SPEC, parseFlowSpec } from "../../src/spec/index.js";
import { fakeContext } from "../fakes/context.js";
import { engineHost } from "../fakes/engine-host.js";

// A valid template that differs from KANBAN: backlog's actions reordered and
// plan routed to claiming, so only a registration from the spec passes.
vi.mock("../../src/spec/index.js", async (importOriginal) => {
	const spec = await importOriginal<typeof import("../../src/spec/index.js")>();
	const { BlockKind } = await import("../../src/blocks/index.js");
	const { KANBAN_SPEC } = spec;

	return {
		...spec,
		KANBAN_SPEC: {
			...KANBAN_SPEC,
			stages: {
				...KANBAN_SPEC.stages,
				backlog: { actions: ["cancel", "start", "plan"] },
			},
			effects: {
				...KANBAN_SPEC.effects,
				plan: {
					block: BlockKind.Goto,
					params: { stage: "claiming" },
					label: "Plan",
				},
			},
		},
	};
});

afterEach(() => {
	globalThis.gafferBbFlow = undefined;
});

describe("enginePlugin with another template", () => {
	it("registers what the template says", async () => {
		const { host, store, loadCore } = engineHost();
		const plugin = enginePlugin(host, store, loadCore);

		await plugin.load();
		const engine = await plugin.build();
		const plan = engine.flow.effects.plan;

		expect(parseFlowSpec(KANBAN_SPEC)).toStrictEqual({ spec: KANBAN_SPEC });
		expect(engine.flow.stages.backlog).toStrictEqual({
			effects: [
				"cancel",
				"start",
				"plan",
				"displace",
				"repin",
				"overBudget",
				"budgetResume",
				"block",
				"enter",
				"machineResume",
			],
		});
		expect(await plan?.run(fakeContext({ taskId: "t" }))).toEqual({
			goto: "claiming",
		});
	});
});
