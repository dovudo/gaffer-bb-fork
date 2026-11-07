import { EffectState } from "gaffer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { actionsPlus, kanban } from "../../test/fixtures/spec-helpers.js";
import { goto } from "../spec/test-spec.js";
import type { FlowSpec } from "../spec/types.js";
import { LiveStatus, Stage } from "../store/index.js";
import { removeTask } from "./remove.js";

// A KANBAN copy whose review also lists a custom `triage`; cancel and onEnter stay KANBAN's.
const TRIAGE_SPEC = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "triage",
		stages: {
			...spec.stages,
			review: { actions: actionsPlus(spec, "review", "triage") },
		},
		effects: {
			...spec.effects,
			triage: { ...goto("needs_human"), label: "Triage" },
		},
	};
})();

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// A pinned task in `stage` running `effectName`, with a live thread.
const running = async (stage: string, effectName: string) => {
	current = createVersionedEngine();
	const test = current;
	const board = versionedBoard(test);
	addVersion(test, TRIAGE_SPEC);
	const { task, coreTaskId } = await idleTaskIn(test, stage);
	const core = liveCore(test, coreTaskId);
	core.effectName = effectName;
	core.effectState = EffectState.Running;
	test.store.attachThread({
		taskId: task.id,
		threadId: "thr-1",
		presetName: "p",
		title: "t",
	});
	test.store.setLiveStatus("thr-1", LiveStatus.Working);
	const call = vi.spyOn(test.fake.core, "call");

	return { test, board, task, coreTaskId, call, counter: core.counter };
};

// The fake core models the cancel call only: it does not run effects or abort a script runner.
describe("forced delete of a pinned task in a working stage", () => {
	it.each([
		["review", "triage"],
		["building", "displace"],
		["building", "repin"],
		["building", "build"],
	])(
		"cancels %s running %s once, fenced, then deletes",
		async (stage, effectName) => {
			const { test, board, task, coreTaskId, call, counter } = await running(
				stage,
				effectName,
			);

			await removeTask(board.ports, "ABC-1", true);

			expect(call).toHaveBeenCalledTimes(1);
			expect(call).toHaveBeenCalledWith(
				coreTaskId,
				"cancel",
				expect.objectContaining({ expectedCounter: counter }),
			);
			expect(liveCore(test, coreTaskId).effectName).toBe("cancel");
			expect(test.store.getTaskById(task.id)).toBeUndefined();
			expect(test.store.getCoreTask(task.id)).toBeUndefined();
		},
	);

	it("keeps the task, its threads and its core link when the cancel is refused", async () => {
		const { test, board, task, coreTaskId, call } = await running(
			"review",
			"triage",
		);
		test.fake.hooks.onBeforeCall(() => {
			liveCore(test, coreTaskId).counter += 1;
		});

		await expect(removeTask(board.ports, "ABC-1", true)).rejects.toThrow();

		expect(call).toHaveBeenCalledTimes(1);
		expect(test.store.getTaskById(task.id)).toBeDefined();
		expect(test.store.listTaskThreads(task.id)).toHaveLength(1);
		expect(test.store.getCoreTask(task.id)?.coreTaskId).toBe(coreTaskId);
		expect(board.changes.count).toBe(0);
	});

	it("still refuses without an engine in a project with no versions", async () => {
		current = createVersionedEngine();
		const test = current;
		const board = versionedBoard(test);
		const { task } = await idleTaskIn(test, "building");
		test.store.setStage(task.id, Stage.Building);
		const call = vi.spyOn(test.fake.core, "call");
		board.state.up = false;

		await expect(removeTask(board.ports, "ABC-1", true)).rejects.toThrow(
			"Gaffer engine is starting; try again in a moment",
		);
		expect(call).not.toHaveBeenCalled();
		expect(test.store.getTaskById(task.id)).toBeDefined();
	});
});
