import {
	buildEffect,
	buildParams,
	investigateEffect,
	investigateParams,
	rebuildEffect,
	rebuildParams,
	retryEffect,
	retryParams,
	reworkEffect,
	reworkParams,
} from "../effects/index.js";
import { block } from "./block.js";
import { BlockKind } from "./types.js";

export const agentBlocks = {
	[BlockKind.Build]: block(buildParams, buildEffect),
	[BlockKind.Rework]: block(reworkParams, reworkEffect),
	[BlockKind.Rebuild]: block(rebuildParams, rebuildEffect),
	[BlockKind.Retry]: block(retryParams, retryEffect),
	[BlockKind.Investigate]: block(investigateParams, investigateEffect),
};
