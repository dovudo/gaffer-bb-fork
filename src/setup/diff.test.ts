import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../spec/index.js";
import { canonicalJson } from "./canonical.js";
import { specDiff } from "./diff.js";
import { diffLines } from "./diff-lines.js";

const lines = (next: typeof KANBAN_SPEC) =>
	diffLines(specDiff(KANBAN_SPEC, next));

describe("specDiff and diffLines", () => {
	it("gives no lines for the same spec or a reordering of keys", () => {
		const reordered = structuredClone(KANBAN_SPEC);
		const claim = reordered.effects.claim;

		if (claim) {
			reordered.effects.claim = {
				label: claim.label,
				params: Object.fromEntries(Object.entries(claim.params).reverse()),
				block: claim.block,
			};
		}

		expect(lines(KANBAN_SPEC)).toEqual([]);
		expect(lines(reordered)).toEqual([]);
		expect(canonicalJson({ b: [2, 1], a: { d: 1, c: 2 } })).toBe(
			'{"a":{"c":2,"d":1},"b":[2,1]}',
		);
	});

	it("lists a rename, an added stage, a removed effect, a changed column and reordered columns", () => {
		const next = structuredClone(KANBAN_SPEC);
		next.name = "custom";
		next.stages.security = { actions: [] };
		delete next.effects.revert;
		next.columns = next.columns.map((column) =>
			column.stage === "done" ? { ...column, title: "Shipped" } : column,
		);
		next.columns.reverse();

		expect(lines(next)).toEqual([
			"renamed flow kanban to custom",
			"added stage security",
			"removed effect revert",
			"changed column done",
			"columns reordered",
		]);
	});

	it("lists every stage, effect and column as added against a null current", () => {
		const added = diffLines(specDiff(null, KANBAN_SPEC));

		expect(added).toEqual([
			...Object.keys(KANBAN_SPEC.stages).map((key) => `added stage ${key}`),
			...Object.keys(KANBAN_SPEC.effects).map((key) => `added effect ${key}`),
			...KANBAN_SPEC.columns.map((column) => `added column ${column.stage}`),
		]);
	});
});
