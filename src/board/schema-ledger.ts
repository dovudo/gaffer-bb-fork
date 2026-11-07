import { z } from "zod";

export enum Phase {
	Claim = "claim",
	Impl = "impl",
	Verify = "verify",
	Review = "review",
	Merge = "merge",
	Resolve = "resolve",
}

export const ledgerSummary = z.object({
	phase: z.enum(Phase),
	attempt: z.number(),
	rejections: z.number(),
	branch: z.string().nullable(),
	runId: z.string().nullable(),
	originThreadId: z.string().nullable(),
});

export type LedgerSummary = z.infer<typeof ledgerSummary>;
