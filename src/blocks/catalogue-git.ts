import {
	approvalGateEffect,
	approvalGateParams,
	approveEffect,
	approveParams,
	checkPrEffect,
	checkPrParams,
	claimEffect,
	claimParams,
	mergeEffect,
	mergeParams,
	openPrEffect,
	openPrParams,
	revertEffect,
	revertParams,
	verifyEffect,
	verifyParams,
	workdirEffect,
	workdirParams,
} from "../effects/index.js";
import { block } from "./block.js";
import { BlockKind } from "./types.js";

export const gitBlocks = {
	[BlockKind.Claim]: block(claimParams, claimEffect),
	[BlockKind.Verify]: block(verifyParams, verifyEffect),
	[BlockKind.Approve]: block(approveParams, approveEffect),
	[BlockKind.Merge]: block(mergeParams, mergeEffect),
	[BlockKind.Revert]: block(revertParams, revertEffect),
	[BlockKind.Workdir]: block(workdirParams, workdirEffect),
	[BlockKind.OpenPr]: block(openPrParams, openPrEffect),
	[BlockKind.CheckPr]: block(checkPrParams, checkPrEffect),
	[BlockKind.ApprovalGate]: block(approvalGateParams, approvalGateEffect),
};
