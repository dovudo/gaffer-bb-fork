import { BlockKind } from "../../src/blocks/index.js";
import { goto } from "../../src/spec/test-spec.js";
import type { FlowSpec } from "../../src/spec/types.js";
import { actionsPlus, kanban, without } from "./spec-helpers.js";

const TODO_EFFECTS = ["plan", "reopen", "stop", "revert"];

// KANBAN without todo: drops plan, reopen, revert and every other todo reference; needs_human equals KANBAN's.
export const NO_TODO_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();
	const stages = without(spec.stages, ["todo"]);

	for (const stage of Object.values(stages)) {
		stage.actions = stage.actions.filter(
			(name) => !TODO_EFFECTS.includes(name),
		);
	}

	return {
		...spec,
		name: "no-todo",
		stages,
		effects: without(spec.effects, TODO_EFFECTS),
		columns: spec.columns.filter((column) => column.stage !== "todo"),
	};
})();

// KANBAN plus a backlog action `triage` and backlog onEnter `welcome`
// ({ block: notify, params: { body: "entered backlog" }, label: "Welcome" }).
export const V1_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "v1",
		stages: {
			...spec.stages,
			backlog: {
				onEnter: "welcome",
				actions: actionsPlus(spec, "backlog", "triage"),
			},
		},
		effects: {
			...spec.effects,
			triage: { ...goto("todo"), label: "Triage" },
			welcome: {
				block: BlockKind.Notify,
				params: { body: "entered backlog" },
				label: "Welcome",
			},
		},
	};
})();
