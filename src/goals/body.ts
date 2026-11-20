import { Stage } from "../store/index.js";
import type { GoalChild } from "./types.js";

const line = (child: GoalChild) => {
	if (child.stage === Stage.Done) {
		return `- [x] ${child.key} ${child.title}`;
	}

	return child.stage === Stage.Canceled
		? `- [x] ~~${child.key} ${child.title}~~ (canceled)`
		: `- [ ] ${child.key} ${child.title}`;
};

// The body of a goal's pull request: the goal's text and a checklist of its tasks; rewritten after every merge.
export const goalPrBody = (
	goal: { key: string; text: string },
	children: readonly GoalChild[],
): string =>
	[
		goal.text.trim(),
		`## Tasks\n${children.map(line).join("\n") || "- (none yet)"}`,
		`_Gaffer goal ${goal.key}: every task of the goal is merged into this branch; this list is updated after each merge._`,
	]
		.filter((part) => part !== "")
		.join("\n\n");

// What has been finished so far, in one string: a change means a task merged or was canceled since the branch
// was last published. Empty while nothing has finished.
export const finishedPrint = (children: readonly GoalChild[]): string =>
	children
		.filter(
			(child) => child.stage === Stage.Done || child.stage === Stage.Canceled,
		)
		.map((child) => `${child.key}:${child.stage}`)
		.sort()
		.join(",");
