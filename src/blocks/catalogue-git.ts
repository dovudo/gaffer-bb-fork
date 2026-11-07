import {
	approveEffect,
	approveParams,
	claimEffect,
	claimParams,
	mergeEffect,
	mergeParams,
	revertEffect,
	revertParams,
	verifyEffect,
	verifyParams,
} from "../effects/index.js";
import { block } from "./block.js";
import { BlockKind } from "./types.js";

export const gitBlocks = {
	[BlockKind.Claim]: block(claimParams, claimEffect),
	[BlockKind.Verify]: block(verifyParams, verifyEffect),
	[BlockKind.Approve]: block(approveParams, approveEffect),
	[BlockKind.Merge]: block(mergeParams, mergeEffect),
	[BlockKind.Revert]: block(revertParams, revertEffect),
};
