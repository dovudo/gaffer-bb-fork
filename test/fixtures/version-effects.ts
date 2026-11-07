import { BlockKind } from "../../src/blocks/index.js";
import { Tone } from "../../src/flow/index.js";
import { goto } from "../../src/spec/test-spec.js";
import type { FlowSpec } from "../../src/spec/types.js";
import { kanban, withDeploy } from "./spec-helpers.js";

// A `deploy` effect as a goto, and the same name as a merge with other options.
export const DEPLOY_GOTO_SPEC: FlowSpec = withDeploy("deploy-goto", {
	...goto("done"),
	label: "Deploy",
});
export const DEPLOY_MERGE_SPEC: FlowSpec = withDeploy("deploy-merge", {
	block: BlockKind.Merge,
	params: { done: "done", reverify: "verifying" },
	label: "Deploy",
});

// A KANBAN copy where only `plan`'s label changes.
export const LABEL_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();
	const plan = spec.effects.plan ?? goto("todo");

	return {
		...spec,
		name: "label",
		effects: { ...spec.effects, plan: { ...plan, label: "Plan it" } },
	};
})();

// KANBAN with backlog onEnter `claim`.
export const BACKLOG_WORK_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();
	const backlog = spec.stages.backlog ?? { actions: [] };

	return {
		...spec,
		name: "backlog-work",
		stages: { ...spec.stages, backlog: { ...backlog, onEnter: "claim" } },
	};
})();

// KANBAN where `cancel` is a goto to canceled instead of stop-then.
export const SOFT_CANCEL_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "soft-cancel",
		effects: {
			...spec.effects,
			cancel: { ...goto("canceled"), label: "Cancel", tone: Tone.Destructive },
		},
	};
})();
