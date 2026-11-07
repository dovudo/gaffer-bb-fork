import {
	customEffect,
	customParams,
	escalateEffect,
	escalateParams,
	gotoEffect,
	gotoParams,
	notifyEffect,
	notifyParams,
	stopThenEffect,
	stopThenParams,
} from "../effects/index.js";
import { block } from "./block.js";
import { BlockKind } from "./types.js";

export const simpleBlocks = {
	[BlockKind.Goto]: block(gotoParams, gotoEffect),
	[BlockKind.StopThen]: block(stopThenParams, stopThenEffect),
	[BlockKind.Notify]: block(notifyParams, notifyEffect),
	[BlockKind.Escalate]: block(escalateParams, escalateEffect),
	[BlockKind.Custom]: block(customParams, customEffect),
};
