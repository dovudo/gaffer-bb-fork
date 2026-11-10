import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { effectOf, stageOf } from "../versions/spec-read.js";

// The action of a stage that ends a wait (block `wake`), whatever the flow calls the stage or the action. A
// stage without one is not a waiting stage, and the engine never wakes a task in it (ADR 0053).
export const wakeActionOf = (
	spec: FlowSpec,
	stageId: string,
): string | undefined =>
	(stageOf(spec, stageId)?.actions ?? []).find(
		(action) => effectOf(spec, action)?.block === BlockKind.Wake,
	);
