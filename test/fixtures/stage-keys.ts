import { BlockKind, type BlockParams } from "../../src/blocks/index.js";

// Every param of every kind (Required makes tsc demand the optional ones too); custom takes
// its script variant, since script and command exclude each other.
export const base: {
	[Kind in BlockKind]: Kind extends BlockKind.Custom
		? Required<Omit<BlockParams[Kind], "command">>
		: Required<BlockParams[Kind]>;
} = {
	[BlockKind.Goto]: { stage: "x" },
	[BlockKind.StopThen]: { stage: "x" },
	[BlockKind.Notify]: { body: "note", stage: "x" },
	[BlockKind.Escalate]: { reason: "why" },
	[BlockKind.Ask]: {},
	[BlockKind.Answer]: { stage: "x" },
	[BlockKind.Claim]: { next: "x" },
	[BlockKind.Build]: { finished: "x", preset: "p", fresh: true },
	[BlockKind.Verify]: { pass: "x", retry: "x" },
	[BlockKind.Approve]: { merge: "x", reverify: "x" },
	[BlockKind.Merge]: { done: "x", reverify: "x", pr: "x" },
	[BlockKind.Rework]: { stage: "x" },
	[BlockKind.Rebuild]: { stage: "x" },
	[BlockKind.RaiseBudget]: { stage: "x" },
	[BlockKind.Retry]: { stage: "x" },
	[BlockKind.Investigate]: { preset: "p" },
	[BlockKind.Revert]: { stage: "x" },
	[BlockKind.Custom]: {
		script: "lint",
		timeoutSeconds: 600,
		pass: "x",
		fail: "x",
	},
	[BlockKind.Wake]: { stage: "x" },
	[BlockKind.Workdir]: { next: "x" },
	[BlockKind.OpenPr]: { open: "x", reviewAuthor: "Sol · AI review" },
	[BlockKind.CheckPr]: { done: "x" },
	[BlockKind.ApprovalGate]: { manual: "x", auto: "x", evaluated: true },
	[BlockKind.Plan]: { review: "x" },
	[BlockKind.ApprovePlan]: { next: "x", start: false },
	[BlockKind.RewritePlan]: { stage: "x" },
	[BlockKind.AiReview]: {
		pass: "x",
		fail: "x",
		provider: "codex",
		model: "gpt-6.1-sol",
		reviewers: [{ provider: "codex", model: "gpt-6.1-sol" }],
		fallback: true,
		reasoning: "high",
		permission: "auto",
		maxRounds: 2,
		waitSeconds: 1500,
		approvalGraceSeconds: 180,
		skipDocsOnly: true,
		docsOnlyPatterns: ["^docs/"],
		onUnavailable: "human",
		author: "Sol · AI review",
	},
	[BlockKind.Evaluate]: {
		done: "x",
		rework: "x",
		wait: "x",
		human: "x",
		plain: "x",
		auto: "x",
		autoComplete: true,
		reviewers: [{ provider: "codex", model: "gpt-6.1-sol" }],
		fallback: true,
		reasoning: "high",
		permission: "auto",
		maxRounds: 6,
		waitSeconds: 1800,
		approvalGraceSeconds: 180,
		author: "Evaluator",
	},
};

// The only params that are not stages; any other param must be in stageKeys.
export const otherKeys: Partial<Record<BlockKind, string[]>> = {
	[BlockKind.Notify]: ["body"],
	[BlockKind.Escalate]: ["reason"],
	[BlockKind.Build]: ["preset", "fresh"],
	[BlockKind.Investigate]: ["preset"],
	[BlockKind.ApprovePlan]: ["start"],
	[BlockKind.Custom]: ["script", "timeoutSeconds"],
	[BlockKind.OpenPr]: ["reviewAuthor"],
	[BlockKind.ApprovalGate]: ["evaluated"],
	[BlockKind.Evaluate]: [
		"autoComplete",
		"reviewers",
		"fallback",
		"reasoning",
		"permission",
		"maxRounds",
		"waitSeconds",
		"approvalGraceSeconds",
		"author",
	],
	[BlockKind.AiReview]: [
		"provider",
		"model",
		"reviewers",
		"fallback",
		"reasoning",
		"permission",
		"maxRounds",
		"waitSeconds",
		"approvalGraceSeconds",
		"skipDocsOnly",
		"docsOnlyPatterns",
		"onUnavailable",
		"author",
	],
};

// Stage params a spec may leave out: KANBAN's own references do not carry them.
export const optionalStageKeys: Partial<Record<BlockKind, string[]>> = {
	[BlockKind.Merge]: ["pr"],
	[BlockKind.Evaluate]: ["wait", "plain"],
};
