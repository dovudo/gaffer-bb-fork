import {
	aiReviewEffect,
	aiReviewParams,
	approvePlanEffect,
	approvePlanParams,
	buildEffect,
	buildParams,
	investigateEffect,
	investigateParams,
	planEffect,
	planParams,
	rebuildEffect,
	rebuildParams,
	retryEffect,
	retryParams,
	reworkEffect,
	reworkParams,
	rewritePlanEffect,
	rewritePlanParams,
} from "../effects/index.js";
import { block } from "./block.js";
import { BlockKind } from "./types.js";

export const agentBlocks = {
	[BlockKind.Build]: block(buildParams, buildEffect),
	[BlockKind.Rework]: block(reworkParams, reworkEffect),
	[BlockKind.Rebuild]: block(rebuildParams, rebuildEffect),
	[BlockKind.Retry]: block(retryParams, retryEffect),
	[BlockKind.Investigate]: block(investigateParams, investigateEffect),
	[BlockKind.AiReview]: block(aiReviewParams, aiReviewEffect),
	[BlockKind.Plan]: block(planParams, planEffect),
	[BlockKind.ApprovePlan]: block(approvePlanParams, approvePlanEffect),
	[BlockKind.RewritePlan]: block(rewritePlanParams, rewritePlanEffect),
};
