import { describe, expect, it } from "vitest";
import { flowSpec, STAGE_ID_RULE } from "./schema.js";
import { minimalSpec } from "./test-spec.js";

const issuesOf = (input: unknown) => {
	const parsed = flowSpec.safeParse(input);

	return parsed.success ? [] : parsed.error.issues;
};

const withStage = (stage: unknown) => ({
	...minimalSpec(),
	stages: { ...minimalSpec().stages, todo: stage },
});

const withEffect = (fields: Record<string, unknown>) => ({
	...minimalSpec(),
	effects: { go: { ...minimalSpec().effects.go, ...fields } },
});

const column = { stage: "todo", title: "T", icon: "circle" };

describe("flowSpec", () => {
	it("accepts a minimal spec", () => {
		expect(issuesOf(minimalSpec())).toEqual([]);
	});

	it("accepts a boolean attention on a stage and rejects anything else", () => {
		expect(issuesOf(withStage({ actions: [], attention: true }))).toEqual([]);
		expect(issuesOf(withStage({ actions: [], attention: false }))).toEqual([]);
		expect(
			issuesOf(withStage({ actions: [], attention: "yes" })).map(
				(issue) => issue.path,
			),
		).toEqual([["stages", "todo", "attention"]]);
	});

	it.each([
		["an unknown top-level key", { ...minimalSpec(), start: "todo" }, []],
		[
			"an unknown stage key",
			withStage({ actions: [], x: 1 }),
			["stages", "todo"],
		],
		["a bad tone", withEffect({ tone: "loud" }), ["effects", "go", "tone"]],
		["an empty label", withEffect({ label: "" }), ["effects", "go", "label"]],
		["a missing actions array", withStage({}), ["stages", "todo", "actions"]],
		[
			"an empty icon",
			{ ...minimalSpec(), columns: [{ stage: "todo", title: "T", icon: "" }] },
			["columns", 0, "icon"],
		],
		[
			"a drag rule it does not know",
			{ ...minimalSpec(), columns: [{ ...column, drag: "sideways" }] },
			["columns", 0, "drag"],
		],
	])("rejects %s", (_case, input, path) => {
		expect(issuesOf(input).map((issue) => issue.path)).toEqual([path]);
	});

	it("rejects an uppercase stage id with the key rule", () => {
		const issues = issuesOf({
			...minimalSpec(),
			stages: { Todo: { actions: [] } },
		});
		const [issue] = issues;

		expect(issues).toHaveLength(1);
		expect(issue?.code).toBe("invalid_key");
		expect(issue?.path).toEqual(["stages", "Todo"]);
		expect(
			issue?.code === "invalid_key" ? issue.issues[0]?.message : undefined,
		).toBe(STAGE_ID_RULE);
	});
});
