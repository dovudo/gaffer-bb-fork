import { describe, expect, it } from "vitest";
import { noopPorts } from "../effects/index.js";
import { EffectName } from "../flow/index.js";
import { BlockKind, effectsOf, KANBAN, type TypedRef } from "./index.js";

describe("KANBAN", () => {
	it("implements every effect name", () => {
		expect(Object.keys(effectsOf(noopPorts, KANBAN)).sort()).toEqual(
			Object.values(EffectName).sort(),
		);
	});

	it("runs only merge and revert one at a time on main", () => {
		const queued = Object.entries(effectsOf(noopPorts, KANBAN))
			.filter(([, effect]) => effect.limit !== undefined || effect.group)
			.map(([name, effect]) => [name, effect.limit, effect.group]);

		expect(queued.sort()).toEqual([
			[EffectName.Merge, 1, "main"],
			[EffectName.Revert, 1, "main"],
		]);
	});

	it("types a reference's params by its kind", () => {
		const refs: TypedRef[] = [
			{
				block: BlockKind.Goto,
				// @ts-expect-error
				params: { stge: "merging" },
			},
		];

		expect(refs).toHaveLength(1);
	});
});
