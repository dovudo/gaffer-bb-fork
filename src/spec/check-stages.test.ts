import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { checkStages } from "./check-stages.js";
import { linesOf, minimalSpec } from "./test-spec.js";
import type { FlowSpec } from "./types.js";

const withTodo = (todo: FlowSpec["stages"][string]): FlowSpec => ({
	...minimalSpec(),
	stages: { ...minimalSpec().stages, todo },
});

const lines = (spec: FlowSpec) => linesOf(checkStages(spec));

describe("checkStages", () => {
	it("accepts a minimal spec", () => {
		expect(checkStages(minimalSpec())).toEqual([]);
	});

	it("rejects an unknown onEnter", () => {
		expect(lines(withTodo({ onEnter: "nope", actions: ["go"] }))).toEqual([
			'stages.todo.onEnter: unknown effect "nope"',
		]);
	});

	it("rejects unknown and repeated actions, in order", () => {
		expect(lines(withTodo({ actions: ["go", "nope", "go", "nope"] }))).toEqual([
			'stages.todo.actions.1: unknown effect "nope"',
			'stages.todo.actions.2: effect "go" is listed twice',
			'stages.todo.actions.3: unknown effect "nope"',
			'stages.todo.actions.3: effect "nope" is listed twice',
		]);
	});

	it("requires a needs_human stage, listed last", () => {
		const spec: FlowSpec = {
			...minimalSpec(),
			stages: { todo: { onEnter: "nope", actions: [] } },
			effects: {
				go: { block: BlockKind.Goto, params: { stage: "todo" }, label: "Go" },
			},
		};

		expect(lines(spec)).toEqual([
			'stages.todo.onEnter: unknown effect "nope"',
			"stages: needs_human stage is required",
		]);
	});

	it.each([
		[{ onEnter: "constructor", actions: [] }, "onEnter", "constructor"],
		[{ actions: ["toString"] }, "actions.0", "toString"],
	])("tests own effect keys only (%j)", (todo, path, effectName) => {
		expect(lines(withTodo(todo))).toEqual([
			`stages.todo.${path}: unknown effect "${effectName}"`,
		]);
	});
});
