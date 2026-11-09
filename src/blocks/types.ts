import type { Effect } from "gaffer";
import type { z } from "zod";
import type { Ports } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import type { catalogue } from "./catalogue.js";
import type { blockRef, composition } from "./schema.js";

// The building blocks an effect is made from.
export enum BlockKind {
	Goto = "goto",
	StopThen = "stopThen",
	Notify = "notify",
	Escalate = "escalate",
	Claim = "claim",
	Build = "build",
	Verify = "verify",
	Approve = "approve",
	Merge = "merge",
	Rework = "rework",
	Rebuild = "rebuild",
	Retry = "retry",
	Investigate = "investigate",
	Revert = "revert",
	// A project script or shell command in a child process (ADR 0033).
	Custom = "custom",
	// The built-in cross-model review of the task's diff by a reviewer thread.
	AiReview = "aiReview",
	// A plain per-task directory, no git (operations flows).
	Workdir = "workdir",
	// Goal planning (ADR 0042): the planner thread, the person-approved creation of tasks, the send-back.
	Plan = "plan",
	ApprovePlan = "approvePlan",
	RewritePlan = "rewritePlan",
}

// `schema` types BlockParams (and the flow spec's upfront check); `create` validates, then builds.
export type Block<Params = unknown> = {
	schema: z.ZodType<Params>;
	create: (ports: Ports, params: unknown) => Effect<BoardData>;
};

// Each kind's params, read from the schema the catalogue registers for it.
export type BlockParams = {
	[Kind in BlockKind]: z.output<(typeof catalogue)[Kind]["schema"]>;
};

// A block reference whose params are checked by tsc, for compositions written in code.
export type TypedRef = {
	[Kind in BlockKind]: { block: Kind; params: BlockParams[Kind] };
}[BlockKind];

// A block reference as JSON, before its params are validated.
export type BlockRef = z.infer<typeof blockRef>;

// Effect name to block reference, as a flow spec holds it.
export type Composition = z.infer<typeof composition>;

// Per kind, the params that name a stage, so the flow spec can check they exist.
export type StageKeys = {
	[Kind in BlockKind]: readonly (keyof BlockParams[Kind])[];
};
