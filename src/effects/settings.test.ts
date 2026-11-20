import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { openDatabase, openStore, writeSettingsRow } from "../store/test-db.js";
import { readSettings, taskSettings } from "./settings.js";

const setup = () => {
	const database = openDatabase();
	const store = openStore(database);
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "one" });

	return { database, store, project, task, settings: taskSettings(store) };
};

describe("taskSettings", () => {
	it("refuses an unknown task and an unconfigured project", () => {
		const { task, settings } = setup();

		expect(() => settings("gone")).toThrow("task gone not found");
		expect(() => settings(task.id)).toThrow(
			"settings of project ABC are not set: run bb gaffer-bb settings set --project ABC --preset <name> --verify name=run (or --reset to accept the defaults: no preset, no checks)",
		);
	});

	it("returns the project's settings once configured, or its invalid-row error", () => {
		const { database, store, project, task, settings } = setup();
		store.updateSettings(project.id, { base: "dev" });

		expect(settings(task.id).base).toBe("dev");

		writeSettingsRow(database, project.id, "not json");

		expect(() => settings(task.id)).toThrow(
			"settings of project ABC are invalid",
		);
	});
});

describe("taskSettings of a task in a goal with a branch (ADR 0075)", () => {
	it("sees the goal's branch as its base and the local merge as its delivery; other tasks see the project's", () => {
		const { store, project, task, settings } = setup();
		const goal = store.createTask({ projectId: project.id, title: "goal" });
		const child = store.createTask({
			projectId: project.id,
			title: "child",
			parentTaskId: goal.id,
		});

		store.updateSettings(project.id, {
			base: "main",
			delivery: "pr",
			goalDelivery: "pr",
		});
		expect(settings(child.id)).toMatchObject({ base: "main", delivery: "pr" });
		expect(settings(child.id).goal).toBeUndefined();

		store.putGoalBranch(goal.id, "gaffer/goal-abc-2", false, "{}", 1);

		expect(settings(child.id)).toMatchObject({
			base: "gaffer/goal-abc-2",
			delivery: "merge",
			goal: {
				goalId: goal.id,
				goalKey: "ABC-2",
				branch: "gaffer/goal-abc-2",
				ownerSet: false,
				project: { base: "main", delivery: "pr", remote: "origin" },
			},
		});
		expect(settings(task.id)).toMatchObject({ base: "main", delivery: "pr" });
		expect(settings(goal.id).base).toBe("main");
	});
});

describe("readSettings", () => {
	it("returns the settings or the getter's error", async () => {
		const found = await readSettings(
			fakePorts(),
			fakeContext({ taskId: "t1" }),
		);
		const failed = await readSettings(
			fakePorts({
				settings: () => {
					throw new Error("not set");
				},
			}),
			fakeContext({ taskId: "t1" }),
		);

		expect(found).toEqual({ settings: fakeSettings });
		expect(failed).toEqual({ error: "not set" });
	});

	it("reads the store task id once per launch, and a replay reuses the snapshot", async () => {
		const getter = vi.fn(() => fakeSettings);
		const ports = fakePorts({ settings: getter });
		const context = fakeContext({ taskId: "t1" });

		await readSettings(ports, context);
		await readSettings(ports, context.rerun());

		expect(getter).toHaveBeenCalledTimes(1);
		expect(getter).toHaveBeenCalledWith("t1");
	});
});
