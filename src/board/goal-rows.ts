import { z } from "zod";
import {
	type GoalChild,
	GoalPhase,
	goalPhaseOf,
	readGoal,
	readPrStatus,
} from "../goals/index.js";
import { GoalDelivery, MergeMethod, type Settings } from "../settings/index.js";
import type { Store, Task } from "../store/index.js";
import { checkedFields, type PrView } from "./pr.js";

// A goal's own branch on its card and in its panel (ADR 0075): the branch, whether the owner named it, where the
// goal stands (its lane follows it, src/ui/goal-lane.ts), and why publishing failed.
export const goalBranchView = z.object({
	branch: z.string(),
	ownerSet: z.boolean(),
	phase: z.enum(GoalPhase),
	note: z.string().nullable(),
	// The project's goalDelivery is pr: the branch is pushed and has a pull request.
	publishes: z.boolean(),
	// The project's base the pull request goes into, and how «Слить сейчас» merges it.
	base: z.string(),
	mergeMethod: z.enum(MergeMethod),
});

export type GoalBranchView = z.infer<typeof goalBranchView>;

const settingsOf = (
	store: Pick<Store, "getSettings">,
	projectId: string,
): Pick<Settings, "goalDelivery" | "base" | "prMergeMethod"> => {
	try {
		return store.getSettings(projectId);
	} catch {
		return {
			goalDelivery: GoalDelivery.Local,
			base: "main",
			prMergeMethod: MergeMethod.Merge,
		};
	}
};

// The goal fields of a row; none for a task that is not a goal with a branch. A closed pull request or a branch
// that could not be published waits for the owner (`attention`).
export const goalRowFields = (
	store: Pick<Store, "getGoalBranch" | "getPrStatus" | "getSettings">,
	task: Task,
	children: readonly Task[],
): { goalBranch: GoalBranchView; pr?: PrView; attention?: true } | null => {
	const record = readGoal(store, task.id);

	if (!record) {
		return null;
	}

	const status = readPrStatus(store, task.id);
	const settings = settingsOf(store, task.projectId);
	const publishes = settings.goalDelivery === GoalDelivery.Pr;
	const kids: GoalChild[] = children.map((child) => ({
		key: child.key,
		title: child.title,
		stage: child.stage,
	}));
	const phase = goalPhaseOf(record.state, kids, status, publishes);
	const pr = record.state.pr;

	return {
		goalBranch: {
			branch: record.branch,
			ownerSet: record.ownerSet,
			phase,
			note: record.state.note,
			publishes,
			base: settings.base,
			mergeMethod: settings.prMergeMethod,
		},
		...(pr
			? {
					pr: {
						url: pr.url,
						number: pr.number,
						state: status?.state ?? null,
						...checkedFields(status),
					},
				}
			: {}),
		...(phase === GoalPhase.Closed || phase === GoalPhase.Blocked
			? { attention: true as const }
			: {}),
	};
};
