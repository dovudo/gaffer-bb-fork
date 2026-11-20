import { describe, expect, it } from "vitest";
import { ChecksState } from "../pr/index.js";
import { GoalDelivery } from "../settings/index.js";
import { Stage } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { nameGoalBranch } from "./name.js";
import { readGoal, savePrStatus, updateGoal } from "./record.js";
import { setGoalBranch } from "./set-branch.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const goal = store.createTask({
		projectId: project.id,
		title: "TRA-641: Mail",
	});
	const task = store.createTask({ projectId: project.id, title: "plain" });

	store.savePlanData(goal.id, "{}");

	return { store, goal, task };
};

describe("naming a goal's branch at plan approval", () => {
	it("names one for goalDelivery pr, none for local, keeps the owner's", () => {
		const { store, goal } = setup();

		expect(
			nameGoalBranch(store, goal, { goalDelivery: GoalDelivery.Local }, 1),
		).toBeNull();
		expect(store.getGoalBranch(goal.id)).toBeUndefined();
		expect(
			nameGoalBranch(store, goal, { goalDelivery: GoalDelivery.Pr }, 1),
		).toBe("gaffer/tra-641-mail");

		expect(
			setGoalBranch(store, goal.key, "claude/tra-641-mail-context", 2),
		).toBeNull();
		expect(
			nameGoalBranch(store, goal, { goalDelivery: GoalDelivery.Pr }, 3),
		).toBe("claude/tra-641-mail-context");
		expect(readGoal(store, goal.id)).toMatchObject({ ownerSet: true });
	});
});

describe("setGoalBranch", () => {
	it("refuses what is not an open goal and bad names", () => {
		const { store, goal, task } = setup();

		expect(setGoalBranch(store, task.key, "x", 1)).toBe("TP-2 is not a goal");
		expect(setGoalBranch(store, goal.key, "bad name", 1)).toContain(
			"letters, digits",
		);
		store.setStage(goal.id, Stage.Done);
		expect(setGoalBranch(store, goal.key, "x", 1)).toBe("goal TP-1 is closed");
	});

	it("keeps the repository, forgets the PR, and refuses while an open PR is there", () => {
		const { store, goal } = setup();

		setGoalBranch(store, goal.key, "one", 1);
		updateGoal(
			store,
			goal.id,
			(state) => ({ ...state, repoPath: "/repo", pr: { number: 7, url: "u" } }),
			2,
		);
		savePrStatus(
			store,
			goal.id,
			{
				number: 7,
				url: "u",
				state: "OPEN",
				draft: true,
				mergeable: "MERGEABLE",
				checks: ChecksState.None,
				failing: [],
				mergeSha: null,
			},
			3,
		);

		expect(setGoalBranch(store, goal.key, "two", 4)).toContain(
			"already has an open pull request #7 from one",
		);
		expect(setGoalBranch(store, goal.key, "one", 4)).toBeNull();

		savePrStatus(
			store,
			goal.id,
			{
				number: 7,
				url: "u",
				state: "CLOSED",
				draft: true,
				mergeable: "MERGEABLE",
				checks: ChecksState.None,
				failing: [],
				mergeSha: null,
			},
			5,
		);
		expect(setGoalBranch(store, goal.key, "two", 6)).toBeNull();
		expect(readGoal(store, goal.id)?.state).toMatchObject({
			repoPath: "/repo",
			pr: null,
		});
	});
});
