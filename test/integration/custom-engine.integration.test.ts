import { afterEach, describe, expect, it, vi } from "vitest";
import { boardHandlers } from "../../src/board/handlers.js";
import { StageName } from "../../src/flow/index.js";
import type { ScriptResult } from "../../src/script/index.js";
import { runPending } from "../fakes/run-pending.js";
import { exitWith, fakeScripts } from "../fakes/scripts.js";
import { versionedBoard } from "../fakes/versioned-board.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion, idleTaskIn, liveCore } from "../fakes/versioned-tasks.js";
import { customEdit, LINT_PARAMS } from "../fixtures/custom-spec.js";
import { kanban } from "../fixtures/spec-helpers.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const engineWith = (results: ScriptResult[] = []) => {
	const scripts = fakeScripts(results);
	const comment = vi.fn();
	current = createVersionedEngine({
		ports: { scripts: scripts.scripts, comment },
	});
	const test = current;
	const handlers = boardHandlers(versionedBoard(test).ports);
	const act = async (key: string, version: number, effect: string) =>
		handlers.runAction({ key, version, effect });

	return { test, scripts, comment, act };
};

describe("a custom effect under the pinned engine", () => {
	it("runs a board action and routes on its exit", async () => {
		const { test, scripts, comment, act } = engineWith([
			exitWith(0),
			exitWith(1),
		]);
		const kept = await idleTaskIn(test, "backlog", "kanban");
		addVersion(test, customEdit(kanban()));
		const passing = await idleTaskIn(test, "backlog", "a");
		const failing = await idleTaskIn(test, "backlog", "b");

		await act(passing.task.key, 1, "lint");
		await runPending(test, passing.coreTaskId);
		await act(failing.task.key, 1, "lint");
		await runPending(test, failing.coreTaskId);

		expect(liveCore(test, passing.coreTaskId).stageName).toBe("review");
		expect(comment).toHaveBeenCalledWith(
			passing.task.id,
			"Gaffer: custom script lint passed",
		);
		expect(liveCore(test, failing.coreTaskId)).toMatchObject({
			stageName: StageName.NeedsHuman,
			data: { reason: "custom script lint failed: exit 1" },
		});
		expect(
			scripts.requests.map((request) => request.env.GAFFER_TASK_ID),
		).toEqual([passing.task.id, failing.task.id]);
		await expect(act(kept.task.key, 1, "lint")).rejects.toThrow("not allowed");
	});

	it("runs a stage's onEnter custom effect", async () => {
		const { test, comment, act } = engineWith();
		addVersion(test, customEdit(kanban()));
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");

		await act(task.key, 1, "toLint");
		await runPending(test, coreTaskId);
		expect(liveCore(test, coreTaskId)).toMatchObject({
			stageName: "lint",
			effectName: "lintRun",
		});

		await runPending(test, coreTaskId);
		expect(liveCore(test, coreTaskId).stageName).toBe("review");
		expect(comment).toHaveBeenCalledWith(
			task.id,
			"Gaffer: custom script lint passed",
		);
	});

	it("keeps each task on the params of its pinned version", async () => {
		const { test, act } = engineWith();
		addVersion(test, customEdit(kanban()));
		const first = await idleTaskIn(test, "backlog", "v1");
		addVersion(test, customEdit(kanban(), { ...LINT_PARAMS, pass: "done" }));
		const second = await idleTaskIn(test, "backlog", "v2");

		await act(first.task.key, 1, "lint");
		await runPending(test, first.coreTaskId);
		await act(second.task.key, 2, "lint");
		await runPending(test, second.coreTaskId);

		expect(liveCore(test, first.coreTaskId).stageName).toBe("review");
		expect(liveCore(test, second.coreTaskId).stageName).toBe("done");
	});
});
