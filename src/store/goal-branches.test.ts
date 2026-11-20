import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const goal = store.createTask({ projectId: project.id, title: "goal" });

	return { store, goal };
};

describe("goal branches", () => {
	it("names a branch, keeps its state, renames it with a fresh state", () => {
		const { store, goal } = setup();

		expect(store.getGoalBranch(goal.id)).toBeUndefined();
		store.putGoalBranch(goal.id, "gaffer/goal-tp-1", false, "{}", 1);
		store.saveGoalState(goal.id, '{"note":"x"}', 2);
		expect(store.getGoalBranch(goal.id)).toEqual({
			goalId: goal.id,
			branch: "gaffer/goal-tp-1",
			ownerSet: false,
			state: '{"note":"x"}',
			updatedAt: 2,
		});

		store.putGoalBranch(goal.id, "claude/tra-641-mail", true, "{}", 3);
		expect(store.listGoalBranches()).toEqual([
			{
				goalId: goal.id,
				branch: "claude/tra-641-mail",
				ownerSet: true,
				state: "{}",
				updatedAt: 3,
			},
		]);
	});

	it("keeps the last PR status of a task and forgets it with the task", () => {
		const { store, goal } = setup();

		store.savePrStatus(goal.id, '{"a":1}', 5);
		store.savePrStatus(goal.id, '{"a":2}', 6);
		expect(store.getPrStatus(goal.id)).toEqual({
			taskId: goal.id,
			data: '{"a":2}',
			checkedAt: 6,
		});
		store.putGoalBranch(goal.id, "b", false, "{}", 1);
		store.deleteTask(goal.id);
		expect(store.listPrStatuses()).toEqual([]);
		expect(store.listGoalBranches()).toEqual([]);
	});
});
