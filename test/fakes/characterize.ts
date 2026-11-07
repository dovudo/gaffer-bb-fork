import type { Effect } from "gaffer";
import type { BoardData } from "../../src/flow/index.js";
import { fakeContext } from "./context.js";

// What one effect run shows a replay: where it goes, its step names in order,
// its data patch applied to RICH_BASE, and its queue settings.
export type Characterized = {
	goto: string | undefined;
	steps: string[];
	data: BoardData | undefined;
	limit: number | undefined;
	group: string | undefined;
};

// A task with every field set, so a data patch shows what it keeps, sets and drops.
export const RICH_BASE: BoardData = {
	taskId: "t1",
	repoPath: "/repo",
	worktreePath: "/repo/.worktrees/t1",
	branch: "gaffer/t1",
	threadId: "old-thread",
	attempts: 2,
	reason: "old reason",
	review: {
		reviewedSha: "abc123",
		commits: ["abc123"],
		diffStat: "",
		verify: [],
	},
	mergedSha: "old-merged",
	mergedBranch: "main",
	baseSha: "old-base",
};

// Runs the effect in a fakeContext that logs step names in call order.
// Takes a lookup result as is: a missing effect fails the case.
export const characterize = async (
	effect: Effect<BoardData> | undefined,
	contextData: BoardData,
): Promise<Characterized> => {
	if (!effect) {
		throw new Error("no effect to characterize");
	}

	const base = fakeContext(contextData);
	const steps: string[] = [];
	const result = await effect.run({
		...base,
		step: (name, work) => {
			steps.push(name);

			return base.step(name, work);
		},
	});

	return {
		goto: result.goto,
		steps,
		data: result.data?.(RICH_BASE),
		limit: effect.limit,
		group: effect.group,
	};
};
