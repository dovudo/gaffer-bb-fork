import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { effectOf, stageOf } from "../versions/spec-read.js";

// The action of a stage that checks a pull request (block `checkPr`), whatever the flow calls the stage or
// the action. A stage without one is not waiting for a PR.
export const checkActionOf = (
	spec: FlowSpec,
	stageId: string,
): string | undefined =>
	(stageOf(spec, stageId)?.actions ?? []).find(
		(action) => effectOf(spec, action)?.block === BlockKind.CheckPr,
	);
