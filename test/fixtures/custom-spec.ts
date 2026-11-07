import { BlockKind } from "../../src/blocks/index.js";
import type { FlowSpec } from "../../src/spec/index.js";
import { actionsPlus } from "./spec-helpers.js";

export const LINT_PARAMS = {
	script: "lint",
	pass: "review",
	fail: "needs_human",
};

// A KANBAN copy with the backlog action `lint` (custom, label 'Run lint') and a stage `lint`
// whose onEnter `lintRun` runs the same params, reached from backlog by `toLint`.
export const customEdit = (
	spec: FlowSpec,
	params: Record<string, unknown> = LINT_PARAMS,
): FlowSpec => ({
	...spec,
	stages: {
		...spec.stages,
		backlog: {
			...spec.stages.backlog,
			actions: [...actionsPlus(spec, "backlog", "lint"), "toLint"],
		},
		lint: { onEnter: "lintRun", actions: ["cancel"] },
	},
	effects: {
		...spec.effects,
		lint: { block: BlockKind.Custom, params, label: "Run lint" },
		lintRun: { block: BlockKind.Custom, params, label: "Lint" },
		toLint: {
			block: BlockKind.Goto,
			params: { stage: "lint" },
			label: "To lint",
		},
	},
	columns: [
		...spec.columns,
		{ stage: "lint", title: "Lint", icon: "list-checks" },
	],
});
