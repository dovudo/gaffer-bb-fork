import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const openTestStore = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const task = store.createTask({ projectId: project.id, title: "task" });

	return { store, taskId: task.id };
};

const notice = (at: number) => ({
	reason: "evaluator — критерий c3 без доказательства",
	round: 2,
	maxRounds: 6,
	returnedAt: at,
});
const input = (taskId: string, at: number, counter = at) => ({
	taskId,
	...notice(at),
	counter,
});

describe("review return notices (ADR 0083)", () => {
	it("counts returns, shows a dismissed notice again on the next return, and clears", () => {
		const { store, taskId } = openTestStore();

		store.recordReviewReturn(input(taskId, 10));
		store.recordReviewReturn(input(taskId, 12, 10));
		store.dismissReviewReturn(taskId, 11);
		expect(store.getReviewReturn(taskId)).toMatchObject({
			returns: 1,
			dismissedAt: 11,
		});

		store.recordReviewReturn({ ...input(taskId, 20), round: 3 });
		store.markReviewReturnsPushed([taskId], 21);
		expect(store.getReviewReturn(taskId)).toEqual({
			taskId,
			...notice(20),
			round: 3,
			returns: 2,
			pushedAt: 21,
			dismissedAt: null,
		});
		expect(store.listReviewReturns()).toHaveLength(1);

		store.clearReviewReturn(taskId);
		expect(store.getReviewReturn(taskId)).toBeUndefined();
	});
});
