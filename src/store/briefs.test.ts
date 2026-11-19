import { describe, expect, it } from "vitest";
import { BriefState } from "./brief-state.js";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });

	return { store, taskId: task.id };
};

describe("owner briefs (ADR 0069)", () => {
	it("moves a brief from queued to running to ready, only from the state it expects", () => {
		const { store, taskId } = setup();

		expect(store.queueBrief(taskId, 3)).toBe(true);
		expect(store.startBrief(taskId, 2, 10)).toBe(false);
		expect(store.startBrief(taskId, 3, 10)).toBe(true);
		expect(store.startBrief(taskId, 3, 11)).toBe(false);
		expect(store.armBrief(taskId, 3, '{"actions":[]}', 5)).toBe(true);
		expect(store.setBriefThread(taskId, 3, "thr-1", "m")).toBe(true);
		expect(store.getBriefByThread("thr-1")?.taskId).toBe(taskId);
		expect(store.refuseBrief("thr-1")).toBe(1);
		expect(store.finishBrief("thr-1", '{"goal":"g"}', "правило")).toBe(true);
		expect(store.finishBrief("thr-1", "{}", null)).toBe(false);
		expect(store.getBriefByThread("thr-1")).toBeUndefined();
		expect(store.getBrief(taskId)).toMatchObject({
			state: BriefState.Ready,
			counter: 3,
			startedAt: 10,
			waitingSince: 5,
			refusals: 1,
			body: '{"goal":"g"}',
			rule: "правило",
		});
	});

	it("keeps only the last brief per task: a new stop starts it over", () => {
		const { store, taskId } = setup();

		store.queueBrief(taskId, 3);
		store.startBrief(taskId, 3, 10);
		store.setBriefThread(taskId, 3, "thr-1", "m");
		store.queueBrief(taskId, 4);

		expect(store.listBriefs()).toEqual([
			expect.objectContaining({
				counter: 4,
				state: BriefState.Queued,
				threadId: null,
				startedAt: null,
				refusals: 0,
			}),
		]);
		expect(store.setBriefThread(taskId, 3, "thr-1", "m")).toBe(false);
	});

	it("gives up a queued or running brief of that stop, never a ready one", () => {
		const { store, taskId } = setup();

		store.queueBrief(taskId, 3);
		expect(store.failBrief(taskId, 3, "no host")).toBe(true);
		expect(store.getBrief(taskId)).toMatchObject({
			state: BriefState.Failed,
			error: "no host",
		});

		store.queueBrief(taskId, 4);
		store.startBrief(taskId, 4, 1);
		store.setBriefThread(taskId, 4, "thr-2", "m");
		store.finishBrief("thr-2", "{}", null);
		expect(store.failBrief(taskId, 4, "late")).toBe(false);
	});

	it("carries only a ready brief of the same stop to a new counter", () => {
		const { store, taskId } = setup();

		store.queueBrief(taskId, 3, "stop-a");
		store.startBrief(taskId, 3, 10);
		store.setBriefThread(taskId, 3, "thr-1", "m");
		expect(store.carryBrief(taskId, 3, 4, "stop-a")).toBe(false);

		store.finishBrief("thr-1", "{}", null);
		expect(store.carryBrief(taskId, 3, 4, "stop-b")).toBe(false);
		expect(store.carryBrief(taskId, 2, 4, "stop-a")).toBe(false);
		expect(store.carryBrief(taskId, 3, 4, "stop-a")).toBe(true);
		expect(store.getBrief(taskId)).toMatchObject({
			state: BriefState.Ready,
			counter: 4,
			stop: "stop-a",
			body: "{}",
		});
	});
});
