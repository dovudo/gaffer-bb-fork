import { z } from "zod";
import { contract, draft } from "../contract/index.js";
import { identifier } from "./inputs.js";

export const contractViewSchema = contract.extend({
	approvedAt: z.string().nullable(),
	updatedAt: z.string(),
});

export type ContractViewData = z.infer<typeof contractViewSchema>;

// The task contract (ADR 0050). contractSave takes a draft: no status and no evidence, those are the
// evaluator's, and a call that sends them is refused.
export const taskContractContract = {
	contractGet: {
		input: z.object({ key: identifier }).strict(),
		output: contractViewSchema.nullable(),
	},
	contractSave: {
		input: z.object({ key: identifier, contract: draft }).strict(),
		output: contractViewSchema,
	},
};
