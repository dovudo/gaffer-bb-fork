import { describe, expect, it } from "vitest";
import {
	base,
	optionalStageKeys,
	otherKeys,
} from "../../test/fixtures/stage-keys.js";
import { isStageName } from "../flow/index.js";
import { BlockKind, KANBAN, paramsSchemaOf, stageKeys } from "./index.js";

const accepts = (kind: BlockKind, params: object): boolean =>
	paramsSchemaOf(kind).safeParse(params).success;

describe("stageKeys", () => {
	it("has an entry per kind", () => {
		expect(Object.keys(stageKeys).sort()).toEqual(
			Object.values(BlockKind).sort(),
		);
	});

	it.each(Object.values(BlockKind))("%s keys take a stage id", (kind) => {
		expect(accepts(kind, base[kind])).toBe(true);

		for (const key of stageKeys[kind]) {
			expect(accepts(kind, { ...base[kind], [key]: "" })).toBe(false);
		}
	});

	it.each(Object.values(BlockKind))("%s lists every stage param", (kind) => {
		const listed = [...stageKeys[kind], ...(otherKeys[kind] ?? [])];

		expect(Object.keys(base[kind]).sort()).toEqual(listed.sort());
	});

	it("lists no stage param for escalate and investigate", () => {
		expect(stageKeys[BlockKind.Escalate]).toEqual([]);
		expect(stageKeys[BlockKind.Investigate]).toEqual([]);
	});

	it.each(Object.entries(KANBAN))("matches the stages of %s", (_name, ref) => {
		const keys = Object.entries(ref.params).flatMap(([key, value]) =>
			typeof value === "string" && isStageName(value) ? [key] : [],
		);

		const required = stageKeys[ref.block].filter(
			(key) => !optionalStageKeys[ref.block]?.includes(key),
		);

		expect(new Set(keys)).toEqual(new Set(required));
	});
});
