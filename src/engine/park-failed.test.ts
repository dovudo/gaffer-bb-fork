import { afterEach, describe, expect, it } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { idleTaskIn, liveCore } from "../../test/fakes/versioned-tasks.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { CommentKind } from "../store/index.js";
import { parkFailed } from "./park-failed.js";
import { createProjection } from "./projection.js";

let v: ReturnType<typeof createVersionedEngine>;

afterEach(() => v?.reset());

// A task idle in `stage` whose effect `effectName` threw, as the core leaves it.
const failedIn = async (
	stage: string,
	effectName: string,
	message = "boom",
) => {
	v = createVersionedEngine();
	const { task, coreTaskId } = await idleTaskIn(v, stage);
	const core = liveCore(v, coreTaskId);

	core.lastError = { effectName, message };

	return { task, core, coreTaskId };
};
const comments = (taskId: string) =>
	v.store
		.listComments(taskId)
		.filter((comment) => comment.kind === CommentKind.System)
		.map((comment) => comment.body);

describe("parkFailed", () => {
	it("parks a task held by a failed effect: reason, mark, comment, needs_human", async () => {
		// The built-in flow: merging starts `merge` and lists no action.
		const { task, core } = await failedIn(
			"merging",
			"merge",
			"cannot lock ref",
		);
		const counter = core.counter;

		const parked = await parkFailed(v.engine, task, structuredClone(core));

		expect(parked.stageName).toBe("merging");
		expect(core.effectName).toBe("block");
		expect(core.counter).toBe(counter + 1);
		expect(core.data).toMatchObject({
			reason: "Effect merge crashed: cannot lock ref",
			effectError: { effect: "merge", message: "cannot lock ref" },
		});
		expect(comments(task.id)).toContain(
			"Gaffer: Effect merge crashed: cannot lock ref; the task is waiting for your decision",
		);
	});

	it("finishes in needs_human through the projection and leaves lastError", async () => {
		const { task, core, coreTaskId } = await failedIn("merging", "merge");

		await createProjection(v.engine)();
		v.fake.hooks.finish(coreTaskId, "needs_human");
		await createProjection(v.engine)();

		expect(core.stageName).toBe("needs_human");
		expect(core.lastError).toEqual({ effectName: "merge", message: "boom" });
		expect(v.store.getTaskById(task.id)?.stage).toBe("needs_human");
	});

	it("is not repeated: a second pass over the same failure sends the same request and no second comment", async () => {
		const { task, core } = await failedIn("merging", "merge");

		await parkFailed(v.engine, task, structuredClone(core));
		const counter = core.counter;

		// The block call is still waiting to run; the pass sees an effect running and leaves it.
		await parkFailed(v.engine, task, structuredClone(core));
		await parkFailed(v.engine, task, structuredClone(core));

		expect(core.counter).toBe(counter);
		expect(
			comments(task.id).filter((body) => body.includes("crashed")),
		).toHaveLength(1);
	});

	it("leaves a task in needs_human, an old error of another stage and a running effect alone", async () => {
		const parked = await failedIn("needs_human", "merge");
		const before = parked.core.counter;

		await parkFailed(v.engine, parked.task, structuredClone(parked.core));
		expect(parked.core.counter).toBe(before);
		expect(parked.core.effectName).toBeNull();
		v.reset();

		const old = await failedIn("review", "gate");
		await parkFailed(v.engine, old.task, structuredClone(old.core));
		expect(old.core.effectName).toBeNull();
		v.reset();

		const running = await failedIn("merging", "merge");
		running.core.effectName = "merge";
		await parkFailed(v.engine, running.task, structuredClone(running.core));
		expect(running.core.effectName).toBe("merge");
	});

	it("uses KANBAN_SPEC's merging as the example stage", () => {
		expect(KANBAN_SPEC.stages.merging?.onEnter).toBe("merge");
	});
});
