import { paramsSchemaOf, stageKeys } from "../blocks/index.js";
import { hasStage } from "./has.js";
import type { FlowSpec, Issue, SpecEffect } from "./types.js";

const usedEffects = (spec: FlowSpec): Set<string> =>
	new Set(
		Object.values(spec.stages).flatMap((stage) =>
			stage.onEnter === undefined
				? stage.actions
				: [stage.onEnter, ...stage.actions],
		),
	);

const paramsIssues = (
	spec: FlowSpec,
	effectName: string,
	entry: SpecEffect,
): Issue[] => {
	const path = ["effects", effectName, "params"];
	const parsed = paramsSchemaOf(entry.block).safeParse(entry.params);

	// Stage params are looked up only once the params pass the block's schema.
	if (!parsed.success) {
		return parsed.error.issues.map((issue) => ({
			path: [...path, ...issue.path],
			message: issue.message,
		}));
	}

	return stageKeys[entry.block].flatMap((key) => {
		const stageId = entry.params[key];

		if (typeof stageId !== "string" || hasStage(spec, stageId)) {
			return [];
		}

		return [{ path: [...path, key], message: `unknown stage "${stageId}"` }];
	});
};

export const checkEffects = (spec: FlowSpec): Issue[] => {
	const used = usedEffects(spec);

	return Object.entries(spec.effects).flatMap(([effectName, entry]) => [
		...(used.has(effectName)
			? []
			: [{ path: ["effects", effectName], message: "not used by any stage" }]),
		...paramsIssues(spec, effectName, entry),
	]);
};
