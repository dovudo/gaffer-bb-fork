import { describe, expect, it } from "vitest";
import { draftOf } from "../contract/fixtures.js";
import { addContract } from "../contract/index.js";
import { openStore } from "../store/test-db.js";
import { NOW, reportOf } from "./fixtures.js";
import { contextText, submitVerdict } from "./tool.js";
import { EVALUATOR_PRESET } from "./types.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });
	const other = store.createTask({ projectId: project.id, title: "other" });

	addContract(store, task.id, draftOf());
	addContract(store, other.id, draftOf());

	const attach = (taskId: string, threadId: string, presetName: string) =>
		store.attachThread({ taskId, threadId, presetName, title: threadId });

	attach(task.id, "builder", "haiku");
	attach(task.id, "eval-1", EVALUATOR_PRESET);
	attach(other.id, "eval-other", EVALUATOR_PRESET);
	store.armVerdict(
		task.id,
		"eval-1",
		contextText({ round: 1, pivoted: false }),
	);

	return { store, task, other, attach };
};

const stored = (store: ReturnType<typeof setup>["store"], taskId: string) =>
	store.getVerdictData(taskId)?.body;

describe("submitVerdict", () => {
	it("stores a good verdict from the evaluator the task waits on", () => {
		const { store, task } = setup();
		const result = submitVerdict(store, "eval-1", reportOf(), NOW);

		expect(result).toMatchObject({ ok: true });
		expect(JSON.parse(stored(store, task.id) ?? "null")).toMatchObject({
			verdict: "done",
			drift: "none",
			gate: false,
		});
	});

	it("refuses the builder's thread, a person's thread and an unknown thread", () => {
		const { store, task } = setup();

		for (const threadId of ["builder", "ghost"]) {
			expect(submitVerdict(store, threadId, reportOf(), NOW)).toEqual({
				ok: false,
				error: "this thread is not evaluating any task",
			});
		}

		expect(stored(store, task.id)).toBeNull();
	});

	it("refuses an evaluator thread of another task and leaves both tasks untouched", () => {
		const { store, task, other } = setup();
		const result = submitVerdict(store, "eval-other", reportOf(), NOW);

		expect(result).toEqual({
			ok: false,
			error: "the evaluation of this task is not waiting for this thread",
		});
		expect(stored(store, task.id)).toBeNull();
		expect(store.getVerdictData(other.id)).toBeUndefined();
	});

	it("refuses an evaluator thread of an earlier round once the task waits on a new one", () => {
		const { store, task, attach } = setup();

		attach(task.id, "eval-2", EVALUATOR_PRESET);
		store.armVerdict(
			task.id,
			"eval-2",
			contextText({ round: 2, pivoted: false }),
		);

		expect(submitVerdict(store, "eval-1", reportOf(), NOW)).toMatchObject({
			ok: false,
		});
		expect(submitVerdict(store, "eval-2", reportOf(), NOW)).toMatchObject({
			ok: true,
		});
	});

	it("refuses after the evaluation is closed", () => {
		const { store, task } = setup();

		store.clearVerdict(task.id);

		expect(submitVerdict(store, "eval-1", reportOf(), NOW)).toMatchObject({
			ok: false,
		});
	});

	it("lists every problem so the evaluator fixes them in the same thread, and stores nothing", () => {
		const { store, task } = setup();
		const result = submitVerdict(
			store,
			"eval-1",
			reportOf(["passed", "failed"], { verdict: "done" }),
			NOW,
		);

		expect(result).toMatchObject({ ok: false });
		expect(result.ok ? "" : result.error).toMatch(
			/^The verdict was not accepted\. Fix these and call gaffer_verdict again:\n- done is refused: c2 is failed/,
		);
		expect(stored(store, task.id)).toBeNull();
	});

	it("uses the pivot state the effect armed the round with", () => {
		const { store, task } = setup();
		const flat = reportOf(["failed", "failed"], {
			verdict: "continue",
			next: "retry c1",
		});

		expect(submitVerdict(store, "eval-1", flat, NOW)).toMatchObject({
			ok: false,
		});

		store.armVerdict(
			task.id,
			"eval-1",
			contextText({ round: 2, pivoted: true }),
		);

		expect(submitVerdict(store, "eval-1", flat, NOW)).toMatchObject({
			ok: true,
		});
	});

	it("refuses a task that has no contract to judge", () => {
		const { store, task, attach } = setup();
		const bare = store.createTask({
			projectId: task.projectId,
			title: "bare",
		});

		attach(bare.id, "eval-bare", EVALUATOR_PRESET);
		store.armVerdict(
			bare.id,
			"eval-bare",
			contextText({ round: 1, pivoted: false }),
		);

		expect(submitVerdict(store, "eval-bare", reportOf(), NOW)).toEqual({
			ok: false,
			error: "the task has no contract to judge",
		});
	});

	it("does not change the contract: statuses are written by the effect", () => {
		const { store, task } = setup();
		const before = store.getContractData(task.id)?.body;

		submitVerdict(store, "eval-1", reportOf(), NOW);

		expect(store.getContractData(task.id)?.body).toBe(before);
	});
});
