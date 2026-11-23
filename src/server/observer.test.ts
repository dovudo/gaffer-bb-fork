import type { Task } from "gaffer";
import { describe, expect, it, vi } from "vitest";
import type { Briefer, Seen } from "../briefer/index.js";
import type { BoardData } from "../flow/index.js";
import type { Notifier } from "../notify/index.js";
import type { Task as StoreTask } from "../store/index.js";
import type { TidyTask } from "../tidy/index.js";
import { pluginObserver } from "./observer.js";

const core = (effectName: string | null): Task<BoardData> => ({
	id: "core-1",
	flowName: "board",
	stageName: "needs_human",
	data: { taskId: "t1" },
	counter: 12,
	enteredAt: 12,
	effectName,
	effectState: null,
	createRequestId: null,
	lastRequestId: null,
	lastRequestCounter: null,
	lastError: null,
});

const task: StoreTask = {
	id: "t1",
	projectId: "p1",
	number: 1,
	key: "ABC-1",
	title: "t",
	description: "",
	priority: "none",
	parentTaskId: null,
	position: 1,
	stage: "needs_human",
	createdAt: "now",
	updatedAt: "now",
};

describe("pluginObserver and the briefer (ADR 0069)", () => {
	it("tells the briefer each task's stop, whether Gaffer heals it and whether an effect runs", async () => {
		const seen: Seen[] = [];
		const pass = vi.fn(async () => {});
		const briefer: Briefer = { task: (item) => seen.push(item), pass };
		const notifier: Notifier = { task: () => {}, pass: async () => {} };
		const observer = pluginObserver({
			notifier,
			sweep: { building: () => {}, pass: async () => {} },
			briefer,
			warn: () => {},
		});

		const parked = core(null);

		parked.data.reason = "verify failed after 3 attempts";
		observer.task(task, parked, { builder: false, attention: true }, false);
		observer.task(
			task,
			core("aiReview"),
			{ builder: false, attention: true },
			true,
		);
		await observer.pass();

		expect(seen).toEqual([
			{
				taskId: "t1",
				counter: 12,
				attention: true,
				quiet: false,
				busy: false,
				stage: "needs_human",
				reason: "verify failed after 3 attempts",
			},
			{
				taskId: "t1",
				counter: 12,
				attention: true,
				quiet: true,
				busy: true,
				stage: "needs_human",
				reason: null,
			},
		]);
		expect(pass).toHaveBeenCalledOnce();
	});
});

describe("pluginObserver and Hermes cards (ADR 0071)", () => {
	it("does not brief a task that mirrors a Hermes card, and still announces it", () => {
		const seen: Seen[] = [];
		const announced: string[] = [];
		const observer = pluginObserver({
			notifier: {
				task: (item) => announced.push(item.key),
				pass: async () => {},
			},
			sweep: { building: () => {}, pass: async () => {} },
			briefer: { task: (item) => seen.push(item), pass: async () => {} },
			unbriefed: (taskId) => taskId === "t1",
			warn: () => {},
		});

		observer.task(task, core(null), { builder: false, attention: true }, false);

		expect(seen).toEqual([]);
		expect(announced).toEqual(["ABC-1"]);
	});
});

describe("pluginObserver and the thread tidy (ADR 0072)", () => {
	it("tells the tidy whether each task is closed and its builder thread, and runs its pass", async () => {
		const seen: TidyTask[] = [];
		const pass = vi.fn(async () => {});
		const observer = pluginObserver({
			notifier: { task: () => {}, pass: async () => {} },
			sweep: { building: () => {}, pass: async () => {} },
			tidy: { task: (item) => seen.push(item), pass },
			warn: () => {},
		});
		const done = { ...core(null), stageName: "done" };
		const canceled = { ...core(null), stageName: "canceled" };

		done.data = { taskId: "t1", threadId: "thr_b" };
		observer.task(task, done, { builder: false, attention: false }, false);
		observer.task(task, canceled, { builder: false, attention: false }, false);
		observer.task(task, core(null), { builder: false, attention: true }, false);
		await observer.pass();

		expect(seen.map((item) => [item.closed, item.builderThreadId])).toEqual([
			[true, "thr_b"],
			[true, null],
			[false, null],
		]);
		expect(seen[0]?.projectId).toBe("p1");
		expect(pass).toHaveBeenCalledOnce();
	});
});

describe("pluginObserver and the watchdog (ADR 0086)", () => {
	it("hands the watchdog every task and runs its pass after the others; its failure is only a warning", async () => {
		const seen: string[] = [];
		const order: string[] = [];
		const warns: string[] = [];
		const observer = pluginObserver({
			notifier: { task: () => {}, pass: async () => {} },
			sweep: { building: () => {}, pass: async () => {} },
			tidy: {
				task: () => {},
				pass: async () => {
					order.push("tidy");
				},
			},
			watchdog: {
				task: (item) => seen.push(`${item.task.key}:${item.core.stageName}`),
				pass: async () => {
					order.push("watchdog");
					throw new Error("boom");
				},
			},
			warn: (message) => warns.push(message),
		});

		observer.task(task, core(null), { builder: false, attention: true }, false);
		observer.task(
			task,
			{ ...core("build"), stageName: "building" },
			{ builder: true, attention: false },
			false,
		);
		await observer.pass();

		expect(seen).toEqual(["ABC-1:needs_human", "ABC-1:building"]);
		expect(order).toEqual(["tidy", "watchdog"]);
		expect(warns).toEqual(["watchdog: Error: boom"]);
	});
});
