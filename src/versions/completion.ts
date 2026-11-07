import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { effectOf, stageOf } from "./spec-read.js";

// ADR 0020. The action an idle build thread submits in `stageId`: set when the stage's onEnter is a build block
// and one of its actions is a goto to that block's finished stage.
export const completionOf = (
	spec: FlowSpec,
	stageId: string,
): string | undefined => {
	const stage = stageOf(spec, stageId);
	const build = stage?.onEnter && effectOf(spec, stage.onEnter);

	if (!stage || !build || build.block !== BlockKind.Build) {
		return undefined;
	}

	return stage.actions.find((action) => {
		const entry = effectOf(spec, action);

		return (
			entry?.block === BlockKind.Goto &&
			entry.params.stage === build.params.finished
		);
	});
};
