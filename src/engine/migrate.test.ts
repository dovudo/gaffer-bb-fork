import { afterEach, describe, expect, it, vi } from "vitest";
import { rawData } from "../../test/fakes/raw-data.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { NO_TODO_SPEC, V1_SPEC } from "../../test/fixtures/version-specs.js";
import { LiveStatus } from "../store/index.js";
import { ApplyMode } from "../versions/index.js";
import { applyFlowVersion } from "./apply.js";
import { callEffect } from "./call.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const versioned = () => {
	current = createVersionedEngine();

	return current;
};

const migrate = (test: ReturnType<typeof versioned>) =>
	applyFlowVersion(
		test.engine,
		test.project.id,
		NO_TODO_SPEC,
		ApplyMode.Migrate,
	);

describe("applyFlowVersion in Migrate mode", () => {
	it("repins an idle task in a kept stage with update and repin only", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const before = liveCore(test, coreTaskId).counter;
		const call = vi.spyOn(test.fake.core, "call");
		const update = vi.spyOn(test.fake.core, "update");

		const result = await migrate(test);
		const v1 = test.store.latestFlowVersion(test.project.id)?.id;

		expect(result).toMatchObject({
			ok: true,
			migrated: ["ABC-1"],
			displaced: [],
		});
		expect(update).toHaveBeenCalledTimes(1);
		expect(call).toHaveBeenCalledTimes(1);
		expect(call).toHaveBeenCalledWith(coreTaskId, "repin", {
			expectedCounter: before,
			requestId: `migrate:${task.id}:${v1}:${before}`,
		});
		expect(liveCore(test, coreTaskId)).toMatchObject({
			stageName: "backlog",
			counter: before + 1,
			data: { flowVersionId: v1 },
		});
		expect(test.store.taskFlowVersion(task.id)).toBe(v1);
		expect(test.store.allFlowMigrations()).toEqual([]);

		test.fake.hooks.finish(coreTaskId);
		expect(await callEffect(test.engine, task.id, "start", before)).toEqual({
			ok: false,
			reason: "Gaffer: start rejected (stale)",
		});
		expect(await callEffect(test.engine, task.id, "start")).toEqual({
			ok: true,
		});
	});

	it("pins a task in a removed stage first, then displaces it", async () => {
		const test = versioned();
		const { coreTaskId } = await idleTaskIn(test, "todo");
		const order: string[] = [];
		test.fake.hooks.onBeforeCall((_taskId, effectName) => {
			order.push(
				`${effectName}@${liveCore(test, coreTaskId).data.flowVersionId}`,
			);
		});

		expect(await migrate(test)).toMatchObject({ displaced: ["ABC-1"] });
		expect(order).toEqual([
			`displace@${test.store.latestFlowVersion(test.project.id)?.id}`,
		]);
	});

	it("drains running and live tasks and keeps closed ones on their pin", async () => {
		const test = versioned();
		const running = await idleTaskIn(test, "building");
		liveCore(test, running.coreTaskId).effectName = "build";
		const live = await idleTaskIn(test, "review");
		test.store.attachThread({
			taskId: live.task.id,
			threadId: "thr",
			presetName: "p",
			title: "t",
		});
		test.store.setLiveStatus("thr", LiveStatus.Working);
		await idleTaskIn(test, "done");
		await idleTaskIn(test, "canceled");
		const call = vi.spyOn(test.fake.core, "call");

		expect(await migrate(test)).toMatchObject({
			migrated: [],
			draining: ["ABC-1", "ABC-2"],
			unfinished: [],
		});
		expect(call).not.toHaveBeenCalled();
		expect(
			test.store.taskPins(test.project.id).map((pin) => pin.flowVersionId),
		).toEqual([null, null, null, null]);
	});

	it("leaves a malformed pin unfinished, never as the built-in", async () => {
		const test = versioned();

		for (const value of ["1", -1, 1.5]) {
			const { task, coreTaskId } = await idleTaskIn(test, "backlog");
			liveCore(test, coreTaskId).data = rawData({
				taskId: task.id,
				flowVersionId: value,
			});
		}

		const call = vi.spyOn(test.fake.core, "call");

		expect(await migrate(test)).toMatchObject({
			unfinished: ["ABC-1", "ABC-2", "ABC-3"],
		});
		expect(call).not.toHaveBeenCalled();
		expect(test.warnings).toHaveLength(3);
	});

	it("does not touch other projects", async () => {
		const test = versioned();
		const other = test.store.createProject({ prefix: "XYZ", name: "Other" });
		const elsewhere = test.store.createTask({
			projectId: other.id,
			title: "x",
		});
		addVersion(test, V1_SPEC);

		await migrate(test);

		expect(test.store.taskFlowVersion(elsewhere.id)).toBeNull();
	});
});
