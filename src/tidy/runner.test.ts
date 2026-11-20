import { describe, expect, it } from "vitest";
import { ThreadsMode } from "../settings/index.js";
import { REFERENCE_PRESET } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { fakeThreads } from "../threads/index.js";
import { createTidy } from "./runner.js";
import { MAX_TIDY_TRIES, TIDY_BATCH, TIDY_GRACE_MS } from "./types.js";

const MIN = 60_000;

// One project with a task whose builder, AI review and a reference thread are attached.
const setup = () => {
	const store = openStore();
	const fake = fakeThreads();
	const project = store.createProject({ prefix: "TP", name: "Truck" });
	const clock = { now: 1_000_000_000 };
	const warnings: string[] = [];
	const tidy = createTidy({
		store,
		threads: fake.threads,
		now: () => clock.now,
		warn: (message) => warnings.push(message),
	});
	const taskWith = (title: string) => {
		const task = store.createTask({ projectId: project.id, title });

		for (const [threadId, presetName] of [
			[`${title}-builder`, "sonnet"],
			[`${title}-review`, "ai-review"],
			[`${title}-source`, REFERENCE_PRESET],
			[`${title}-own`, "attached"],
		]) {
			store.attachThread({ taskId: task.id, threadId, presetName, title });
		}

		return task;
	};
	const see = (taskId: string, closed: boolean, builder: string | null) =>
		tidy.task({
			taskId,
			projectId: project.id,
			closed,
			builderThreadId: builder,
		});

	return { store, fake, project, clock, warnings, tidy, taskWith, see };
};

describe("the thread tidy (ADR 0072)", () => {
	it("archives the threads Gaffer started for a closed task after the grace, once", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.see(task.id, true, "a-builder");
		await x.tidy.pass();
		expect(x.fake.archived).toEqual([]);

		x.clock.now += TIDY_GRACE_MS;
		x.see(task.id, true, "a-builder");
		await x.tidy.pass();
		expect(x.fake.archived).toEqual(["a-builder", "a-review"]);

		x.see(task.id, true, "a-builder");
		await x.tidy.pass();
		expect(x.fake.archived).toEqual(["a-builder", "a-review"]);
	});

	it("never archives the threads of an open task", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.see(task.id, false, "a-builder");
		x.clock.now += 2 * TIDY_GRACE_MS;
		await x.tidy.pass();

		expect(x.fake.archived).toEqual([]);
	});

	it("counts the grace from when the task closed: an old closed task is archived on the first pass (the backfill)", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.store.recordStageVisit({
			taskId: task.id,
			stage: "done",
			lane: "done",
			at: x.clock.now - 3 * 24 * 60 * MIN,
		});
		x.see(task.id, true, "a-builder");
		await x.tidy.pass();

		expect(x.fake.archived).toEqual(["a-builder", "a-review"]);
	});

	it("archives at most a batch per pass, the rest on later passes", async () => {
		const x = setup();
		const tasks = Array.from({ length: TIDY_BATCH }, (_, index) =>
			x.taskWith(`t${index}`),
		);

		for (const task of tasks) {
			x.see(task.id, true, null);
		}

		x.clock.now += TIDY_GRACE_MS;
		await x.tidy.pass();
		expect(x.fake.archived).toHaveLength(TIDY_BATCH);

		for (const task of tasks) {
			x.see(task.id, true, null);
		}

		await x.tidy.pass();
		expect(x.fake.archived).toHaveLength(2 * TIDY_BATCH);
	});

	it("unarchives the builder thread when the task is reopened, and archives it again when it closes", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.see(task.id, true, "a-builder");
		x.clock.now += TIDY_GRACE_MS;
		await x.tidy.pass();

		x.see(task.id, false, "a-builder");
		await x.tidy.pass();
		expect(x.fake.unarchived).toEqual(["a-builder"]);

		x.see(task.id, true, "a-builder");
		x.clock.now += TIDY_GRACE_MS;
		await x.tidy.pass();
		expect(x.fake.archived).toEqual(["a-builder", "a-review", "a-builder"]);
	});

	it("unarchives a builder thread it archived before a restart when the task is open", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.store.markThreadTidied("a-builder", x.clock.now);
		x.see(task.id, false, "a-builder");
		await x.tidy.pass();

		expect(x.fake.unarchived).toEqual(["a-builder"]);
	});

	it("leaves every thread visible when the project keeps threads", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.store.updateSettings(x.project.id, { threads: ThreadsMode.Keep });
		x.see(task.id, true, "a-builder");
		x.clock.now += TIDY_GRACE_MS;
		await x.tidy.pass();

		expect(x.fake.archived).toEqual([]);
	});

	it("gives a thread up after a few failed archives", async () => {
		const x = setup();
		const task = x.taskWith("a");

		x.fake.threads.archive = async () => {
			throw new Error("bb is down");
		};
		x.see(task.id, true, "a-builder");
		x.clock.now += TIDY_GRACE_MS;

		for (let pass = 0; pass < MAX_TIDY_TRIES + 1; pass += 1) {
			x.see(task.id, true, "a-builder");
			await x.tidy.pass();
		}

		expect(x.store.listUntidiedThreads(task.id)).toEqual([]);
		expect(x.warnings).toHaveLength(2 * MAX_TIDY_TRIES);
	});
});
