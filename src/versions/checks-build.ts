import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { completionOf } from "./completion.js";
import { effectOf } from "./spec-read.js";

const isBuild = (spec: FlowSpec, effectName: string | undefined) =>
	effectName !== undefined &&
	effectOf(spec, effectName)?.block === BlockKind.Build;

// A build block only as an onEnter, and that stage lists a goto to the block's finished stage,
// so an idle build thread has an action to submit (completionOf).
export const buildIssues = (spec: FlowSpec): string[] =>
	Object.entries(spec.stages).flatMap(([stageId, stage]) => [
		...stage.actions
			.filter((action) => isBuild(spec, action))
			.map(
				(action) =>
					`stages.${stageId}.actions: ${action} is a build block, which runs only as an onEnter`,
			),
		...(isBuild(spec, stage.onEnter) &&
		completionOf(spec, stageId) === undefined
			? [
					`stages.${stageId}: build onEnter ${stage.onEnter} needs an action that is a goto to its finished stage`,
				]
			: []),
	]);
