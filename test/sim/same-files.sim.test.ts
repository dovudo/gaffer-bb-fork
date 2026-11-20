import { afterEach, describe, expect, it, vi } from "vitest";
import { type QueueWorld, queueWorld } from "./queue-world.js";

// Tasks of one goal that change the same files do not run side by side (ADR 0078), over the whole engine: the
// real store, projection, queue and board with a fake core. The operations flow keeps a started task in
// `working` until the test finishes it.
vi.setConfig({ testTimeout: 60_000 });

let current: QueueWorld | undefined;

afterEach(() => current?.w.cleanup());

const goalWith = async (areas: (string[] | null)[]) => {
	const x = await queueWorld({ settings: { maxRunning: 4 } });
	const goal = x.w.store.createTask({
		projectId: x.w.project.id,
		title: "goal",
	});
	const keys = areas.map((touches, index) => {
		const task = x.w.store.createTask({
			projectId: x.w.project.id,
			title: `part ${index + 1}`,
			parentTaskId: goal.id,
		});

		x.w.store.setTaskTouches(task.id, touches);

		return task.key;
	});

	current = x;

	return { x, keys };
};

describe("tasks of one goal that touch the same files", () => {
	it("run one after the other: the second waits in the queue, named, then starts", async () => {
		const { x, keys } = await goalWith([
			["scripts/mail-driver-eval-runner.ts"],
			["scripts/", "test/fixtures/replay/**"],
		]);
		const [first = "", second = ""] = keys;

		await x.dragOnly(first);
		await x.dragOnly(second);
		await x.w.settle();

		expect(x.stages()).toMatchObject({ [first]: "working", [second]: "todo" });
		expect((await x.row(second)).queue).toEqual({
			position: 1,
			reason: `ждёт ${first}: меняют одни и те же файлы`,
		});

		await x.finish(first);

		expect(x.w.stageOf(second)).toBe("working");
	});

	it("are not held when the areas are unknown or separate", async () => {
		const { x, keys } = await goalWith([["src/"], null, ["docs/"]]);

		for (const key of keys) {
			await x.dragOnly(key);
		}

		await x.w.settle();

		expect(keys.map((key) => x.w.stageOf(key))).toEqual([
			"working",
			"working",
			"working",
		]);
	});
});
