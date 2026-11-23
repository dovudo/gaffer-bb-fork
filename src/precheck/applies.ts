import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import type { Applies } from "./types.js";

const hasBlock = (spec: FlowSpec, block: BlockKind) =>
	Object.values(spec.effects).some((effect) => effect.block === block);

// The marks a flow can earn: a flow with no AI review or no evaluator shows that mark as not run.
export const appliesIn = (spec: FlowSpec): Applies => ({
	ai: hasBlock(spec, BlockKind.AiReview),
	evaluator: hasBlock(spec, BlockKind.Evaluate),
});
