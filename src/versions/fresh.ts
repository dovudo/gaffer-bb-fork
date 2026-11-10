import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { effectOf, stageOf } from "./spec-read.js";

// Whether the stage's build starts a new thread for every round (ADR 0052): its onEnter is a build block with
// `fresh: true`. Only such a stage has a round limit to enforce.
export const freshBuildIn = (spec: FlowSpec, stageId: string): boolean => {
	const onEnter = stageOf(spec, stageId)?.onEnter;
	const build = onEnter === undefined ? undefined : effectOf(spec, onEnter);

	return build?.block === BlockKind.Build && build.params.fresh === true;
};
