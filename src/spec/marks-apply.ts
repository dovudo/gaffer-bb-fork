import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "./types.js";

const hasBlock = (spec: FlowSpec, block: BlockKind) =>
	Object.values(spec.effects).some((effect) => effect.block === block);

// The marks of the check before Review a flow can earn (ADR 0083): a flow with no AI review or no evaluator shows
// that mark as not run.
export const marksApplyIn = (
	spec: FlowSpec,
): { ai: boolean; evaluator: boolean } => ({
	ai: hasBlock(spec, BlockKind.AiReview),
	evaluator: hasBlock(spec, BlockKind.Evaluate),
});
