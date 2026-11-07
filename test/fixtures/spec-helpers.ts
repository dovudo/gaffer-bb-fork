import { KANBAN_SPEC } from "../../src/spec/index.js";
import type { FlowSpec, SpecEffect } from "../../src/spec/types.js";

// A deep copy, so a fixture never shares KANBAN's block params.
export const kanban = (): FlowSpec => structuredClone(KANBAN_SPEC);

export const without = <Value>(
	record: Record<string, Value>,
	names: string[],
) =>
	Object.fromEntries(
		Object.entries(record).filter(([name]) => !names.includes(name)),
	);

// The stage's actions with `extra` appended; an unknown stage has none.
export const actionsPlus = (spec: FlowSpec, stageId: string, extra: string) => [
	...(spec.stages[stageId]?.actions ?? []),
	extra,
];

// A KANBAN copy with a `security` stage; `start` and `cancel` leave it.
export const withSecurity = (name: string): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name,
		stages: { ...spec.stages, security: { actions: ["start", "cancel"] } },
		columns: [
			...spec.columns,
			{ stage: "security", title: "Security", icon: "shield" },
		],
	};
};

// A KANBAN copy whose review also offers `deploy`.
export const withDeploy = (name: string, deploy: SpecEffect): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name,
		stages: {
			...spec.stages,
			review: { actions: actionsPlus(spec, "review", "deploy") },
		},
		effects: { ...spec.effects, deploy },
	};
};
