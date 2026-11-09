import { describe, expect, it } from "vitest";
import { createTestEngine } from "../../test/fakes/engine.js";
import { ensureCoreTask } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import { LiveStatus, REFERENCE_PRESET } from "../store/index.js";
import { lifecycleHandlers } from "./index.js";

const setup = async (stage: StageName) => {
	const test = createTestEngine();
	const task = test.addTask("One");
	const coreTaskId = await ensureCoreTask(test.engine, task.id);
	const core = test.fake.tasks.get(coreTaskId);

	test.fake.enter(coreTaskId, stage);

	if (core) {
		core.effectName = null;
		core.data = { ...core.data, threadId: "thr-build" };
	}

	for (const threadId of ["thr-build", "thr-other"]) {
		test.store.attachThread({
			taskId: task.id,
			threadId,
			presetName: "p",
			title: "t",
		});
	}

	const warnings: string[] = [];
	const handlers = lifecycleHandlers({
		store: test.store,
		engine: () => test.engine,
		warn: (message) => warnings.push(message),
	});

	return { ...test, task, core, handlers, warnings };
};

describe("lifecycle", () => {
	it("calls built when the task's own thread goes idle", async () => {
		const { core, handlers } = await setup(StageName.Building);

		await handlers.idle("thr-build");

		expect(core?.effectName).toBe("built");
	});

	it("calls built when the build thread fails", async () => {
		const { core, handlers, store } = await setup(StageName.Building);

		await handlers.failed("thr-build");

		expect(core?.effectName).toBe("built");
		expect(store.getThread("thr-build")?.liveStatus).toBe(LiveStatus.Failed);
	});

	it("drops an idle event while an effect runs", async () => {
		const { core, handlers } = await setup(StageName.Building);

		if (core) {
			core.effectName = "build";
		}

		await handlers.idle("thr-build");

		expect(core?.effectName).toBe("build");
	});

	it("ignores an idle thread that is not the build thread", async () => {
		const { core, handlers, store } = await setup(StageName.Building);

		await handlers.idle("thr-other");

		expect(core?.effectName).toBeNull();
		expect(store.getThread("thr-other")?.liveStatus).toBe(LiveStatus.Idle);
	});

	it("ignores an idle thread outside building and unknown threads", async () => {
		const { core, handlers } = await setup(StageName.Review);

		await handlers.idle("thr-build");
		await handlers.idle("thr-unknown");

		expect(core?.effectName).toBeNull();
	});

	it("keeps live_status in step with thread events", async () => {
		const { handlers, store } = await setup(StageName.Review);
		const status = () => store.getThread("thr-build")?.liveStatus;

		handlers.active("thr-build");
		expect(status()).toBe(LiveStatus.Working);

		handlers.failed("thr-build");
		expect(status()).toBe(LiveStatus.Failed);

		handlers.deleted("thr-build");
		expect(status()).toBe(LiveStatus.Completed);
	});

	it("leaves a reference thread alone when the user continues it by hand", async () => {
		const { core, handlers, store, task } = await setup(StageName.Building);

		store.attachThread({
			taskId: task.id,
			threadId: "thr-user-session",
			presetName: REFERENCE_PRESET,
			title: "old session",
			liveStatus: LiveStatus.Idle,
		});

		handlers.active("thr-user-session");
		expect(store.getThread("thr-user-session")?.liveStatus).toBe(
			LiveStatus.Idle,
		);

		handlers.failed("thr-user-session");
		expect(store.getThread("thr-user-session")?.liveStatus).toBe(
			LiveStatus.Idle,
		);

		// It never completes the build either: only the task's own builder thread does.
		await handlers.idle("thr-user-session");
		expect(core?.effectName).toBeNull();
	});
});
