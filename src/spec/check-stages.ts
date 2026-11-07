import { StageName } from "../flow/index.js";
import { hasEffect, hasStage } from "./has.js";
import type { FlowSpec, Issue } from "./types.js";

const unknownEffect = (path: PropertyKey[], effectName: string): Issue => ({
	path,
	message: `unknown effect "${effectName}"`,
});

const actionIssues = (
	spec: FlowSpec,
	stageId: string,
	actions: string[],
): Issue[] => {
	const seen = new Set<string>();

	return actions.flatMap((action, index) => {
		const path = ["stages", stageId, "actions", index];
		const issues = hasEffect(spec, action) ? [] : [unknownEffect(path, action)];

		if (seen.has(action)) {
			issues.push({ path, message: `effect "${action}" is listed twice` });
		}

		seen.add(action);

		return issues;
	});
};

export const checkStages = (spec: FlowSpec): Issue[] => {
	const issues = Object.entries(spec.stages).flatMap(([stageId, stage]) => [
		...(stage.onEnter === undefined || hasEffect(spec, stage.onEnter)
			? []
			: [unknownEffect(["stages", stageId, "onEnter"], stage.onEnter)]),
		...actionIssues(spec, stageId, stage.actions),
	]);

	if (!hasStage(spec, StageName.NeedsHuman)) {
		issues.push({
			path: ["stages"],
			message: `${StageName.NeedsHuman} stage is required`,
		});
	}

	return issues;
};
