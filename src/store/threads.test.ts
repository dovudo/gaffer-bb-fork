import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";
import { LiveStatus } from "./types.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "GAF", name: "x" });
	const task = store.createTask({ projectId: project.id, title: "a" });

	return { store, task };
};

const thread = (taskId: string, threadId: string) => ({
	taskId,
	threadId,
	presetName: "builder",
	title: "Build",
});

describe("task threads", () => {
	it("attaches with starting status and lists per task", () => {
		const { store, task } = setup();
		const attached = store.attachThread(thread(task.id, "thr_1"));

		store.attachThread(thread(task.id, "thr_2"));

		expect(attached.liveStatus).toBe(LiveStatus.Starting);
		expect(store.getThread("thr_1")).toEqual(attached);
		expect(store.listTaskThreads(task.id).map((t) => t.threadId)).toEqual([
			"thr_1",
			"thr_2",
		]);
	});

	it("keeps the largest token total a thread reported (ADR 0044)", () => {
		const { store, task } = setup();

		store.attachThread(thread(task.id, "thr_1"));
		expect(store.getThread("thr_1")?.tokens).toBeNull();
		expect(store.recordThreadTokens("thr_1", 100)).toBe(true);
		expect(store.recordThreadTokens("thr_1", 100)).toBe(false);
		expect(store.recordThreadTokens("thr_1", 40)).toBe(false);
		expect(store.recordThreadTokens("thr_1", 250)).toBe(true);
		expect(store.recordThreadTokens("nope", 5)).toBe(false);
		expect(store.getThread("thr_1")?.tokens).toBe(250);
	});

	it("keeps thread ids unique", () => {
		const { store, task } = setup();

		store.attachThread(thread(task.id, "thr_1"));
		expect(() => store.attachThread(thread(task.id, "thr_1"))).toThrow();
	});

	it("updates live status and detaches", () => {
		const { store, task } = setup();

		store.attachThread(thread(task.id, "thr_1"));

		expect(store.setLiveStatus("thr_1", LiveStatus.Working)).toBe(true);
		expect(store.setLiveStatus("nope", LiveStatus.Working)).toBe(false);
		expect(store.getThread("thr_1")?.liveStatus).toBe("working");
		expect(store.detachThread("thr_1")).toBe(true);
		expect(store.detachThread("thr_1")).toBe(false);
	});
});
