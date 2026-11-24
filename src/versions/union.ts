import type { Flow } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { FlowSpec } from "../spec/index.js";
import { InternalEffect } from "./types.js";

type Stages = Flow<BoardData>["stages"];

const unique = (names: string[]) => [...new Set(names)];

// The onEnter every spec with the stage agrees on (all missing agrees), else `enter`.
export const unionOnEnter = (
	specs: FlowSpec[],
	stageId: string,
): string | undefined => {
	const named = unique(
		specs
			.filter((spec) => Object.hasOwn(spec.stages, stageId))
			.map((spec) => spec.stages[stageId]?.onEnter ?? ""),
	);

	return named.length > 1 ? InternalEffect.Enter : named[0] || undefined;
};

// Stages in first-appearance order; actions deduplicated plus the internal effects; onEnter shared or `enter`.
export const unionStages = (specs: FlowSpec[]): Stages => {
	const stageIds = unique(specs.flatMap((spec) => Object.keys(spec.stages)));
	const stages: Stages = {};

	for (const stageId of stageIds) {
		const onEnter = unionOnEnter(specs, stageId);
		const actions = specs.flatMap((spec) =>
			Object.hasOwn(spec.stages, stageId)
				? (spec.stages[stageId]?.actions ?? [])
				: [],
		);
		stages[stageId] = {
			...(onEnter === undefined ? {} : { onEnter }),
			effects: unique([
				...actions,
				InternalEffect.Displace,
				InternalEffect.Repin,
				InternalEffect.OverBudget,
				InternalEffect.BudgetResume,
				InternalEffect.Block,
				// The machine watcher runs a stage again, or sends an older park back (ADR 0087).
				InternalEffect.Enter,
				InternalEffect.MachineResume,
			]),
		};
	}

	return stages;
};

// Every effect name of the specs, then the internal effects; dispatchers registers one effect per name.
export const effectNames = (specs: FlowSpec[]): string[] =>
	unique([
		...specs.flatMap((spec) => Object.keys(spec.effects)),
		...Object.values(InternalEffect),
	]);
