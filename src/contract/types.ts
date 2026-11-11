import type { z } from "zod";
import type { contract, criterion, draft, gate } from "./schema.js";

// How a criterion is checked: the evaluator runs a command, inspects files or pages, or only the owner can confirm.
export enum CheckKind {
	Command = "command",
	Inspect = "inspect",
	Owner = "owner",
}

// Kepner-Tregoe decision analysis (ADR 0062): a MUST is required for done and a WANT is judged and reported
// but never blocks done and never counts for the stall rule.
export enum Priority {
	Must = "must",
	Want = "want",
}

// Set only by the evaluator (ADR 0050); a new or edited criterion is pending.
export enum CriterionStatus {
	Pending = "pending",
	Passed = "passed",
	Failed = "failed",
}

// An action the pipeline never performs by itself: a person does it.
export enum GateKind {
	Deploy = "deploy",
	Send = "send",
	Spend = "spend",
	Delete = "delete",
	Other = "other",
}

export type Contract = z.infer<typeof contract>;
export type Criterion = z.infer<typeof criterion>;
export type Gate = z.infer<typeof gate>;
type DraftInput = z.infer<typeof draft>;

// What an owner may write, ids filled in: no status, no evidence.
export type Draft = Omit<DraftInput, "criteria"> & {
	criteria: (Omit<DraftInput["criteria"][number], "id"> & { id: string })[];
};

export type Checked<Value = unknown> =
	| { ok: true; value: Value }
	| { ok: false; errors: string[] };

export const MAX_CRITERIA = 20;
