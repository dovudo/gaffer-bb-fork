import { BlockKind } from "../blocks/index.js";
import { formatIssue } from "./format.js";
import type { FlowSpec, Issue, SpecEffect } from "./types.js";

// The smallest valid spec: `todo` moves to `needs_human` through one goto.
export const minimalSpec = (): FlowSpec => ({
	name: "mini",
	stages: {
		todo: { actions: ["go"] },
		needs_human: { actions: [] },
	},
	effects: {
		go: {
			block: BlockKind.Goto,
			params: { stage: "needs_human" },
			label: "Go",
		},
	},
	columns: [
		{ stage: "todo", title: "To do", icon: "circle" },
		{ stage: "needs_human", title: "Needs human", icon: "hand" },
	],
});

// Issues as the readable lines parseFlowSpec returns.
export const linesOf = (issues: Issue[]): string[] =>
	issues.map((issue) => formatIssue(issue.path, issue.message));

// The minimal spec with `effects` in place of its own, all called from `todo`.
export const withEffects = (effects: Record<string, SpecEffect>): FlowSpec => ({
	...minimalSpec(),
	stages: { ...minimalSpec().stages, todo: { actions: Object.keys(effects) } },
	effects,
});

export const goto = (stage: string): SpecEffect => ({
	block: BlockKind.Goto,
	params: { stage },
	label: "Go",
});
