import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { createTask } from "./create.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const board = () => {
	current = createVersionedEngine();
	current.store.savePreset({
		name: "haiku-builder",
		providerId: "claude-code",
		modelId: "claude-haiku-5-5",
		reasoningLevel: "low",
		permissionMode: "auto",
		environmentKind: "unmanaged",
		instructions: "",
	});

	return { test: current, ports: versionedBoard(current).ports };
};

// The task's own preset from the New task window (ADR 0090).
describe("createTask with a preset", () => {
	it("keeps the preset and shows it on the task panel", async () => {
		const { test, ports } = board();
		const detail = await createTask(ports, {
			tracker: test.project.id,
			title: "New",
			preset: "haiku-builder",
		});
		const task = test.store.getTaskByKey(detail.task.key);

		expect(task && test.store.taskPresetOverride(task.id)).toBe(
			"haiku-builder",
		);
		expect(detail.taskModel).toBe(
			"haiku-builder (claude-code · claude-haiku-5-5)",
		);
	});

	it("runs on the project's preset without one", async () => {
		const { test, ports } = board();
		const detail = await createTask(ports, {
			tracker: test.project.id,
			title: "New",
		});

		expect(detail.taskModel).toBeNull();
	});

	it("refuses a preset that does not exist and creates nothing", async () => {
		const { test, ports } = board();

		await expect(
			createTask(ports, {
				tracker: test.project.id,
				title: "New",
				preset: "ghost",
			}),
		).rejects.toThrow(/preset ghost does not exist/);
		expect(test.store.listTasks()).toEqual([]);
	});
});
