import { goto } from "../../src/spec/test-spec.js";
import type { FlowSpec } from "../../src/spec/types.js";
import { actionsPlus, withSecurity } from "./spec-helpers.js";

// KANBAN plus a stage `security` reached by the effect `secure`.
export const SECURITY_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = withSecurity("security");

	return {
		...spec,
		stages: {
			...spec.stages,
			backlog: { actions: actionsPlus(spec, "backlog", "secure") },
		},
		effects: {
			...spec.effects,
			secure: { ...goto("security"), label: "Secure" },
		},
	};
})();

// KANBAN where `plan` goes to `security` instead of todo.
export const RETARGET_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = withSecurity("retarget");

	return {
		...spec,
		effects: { ...spec.effects, plan: { ...goto("security"), label: "Plan" } },
	};
})();
