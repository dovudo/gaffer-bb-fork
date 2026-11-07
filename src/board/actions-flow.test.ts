import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import {
	BOARD_SPEC,
	NO_TODO_SPEC,
	V1_SPEC,
} from "../../test/fixtures/version-specs.js";
import { CommentKind } from "../store/index.js";
import { boardHandlers } from "./handlers.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// A task idle in `stage`, pinned to `spec` (null: the built-in spec), with the board's handlers.
const taskUnder = async (spec: unknown, stage: string) => {
	current = createVersionedEngine();
	const test = current;
	const board = versionedBoard(test);

	if (spec !== null) {
		addVersion(test, spec);
	}

	const { task, coreTaskId } = await idleTaskIn(test, stage);
	const comments = () =>
		test.store
			.listComments(task.id)
			.map((comment) => [comment.kind, comment.body]);

	return {
		test,
		handlers: boardHandlers(board.ports),
		task,
		coreTaskId,
		comments,
	};
};

describe("runAction", () => {
	it("runs a spec action and writes its label", async () => {
		const { handlers, task, coreTaskId, test, comments } = await taskUnder(
			V1_SPEC,
			"backlog",
		);

		const result = await handlers.runAction({
			key: task.key,
			version: 1,
			effect: "triage",
		});

		expect(result.ok).toBe(true);
		expect(liveCore(test, coreTaskId).effectName).toBe("triage");
		expect(comments()).toEqual([[CommentKind.System, "Triage by You"]]);
	});

	it("refuses an action the pinned stage lacks, and built-in actions", async () => {
		const { handlers, task, comments, test } = await taskUnder(null, "backlog");
		// V1 registers backlog's triage; the task stays pinned to the built-in spec.
		addVersion(test, V1_SPEC);
		const run = (effect: string) =>
			handlers.runAction({ key: task.key, version: 1, effect });

		await expect(run("nope")).rejects.toThrow(
			"Gaffer: nope is not allowed here",
		);
		await expect(run("triage")).rejects.toThrow(
			"Gaffer: triage is not allowed in backlog",
		);
		await expect(run("plan")).rejects.toThrow(
			"Gaffer: Plan is a built-in action; use the board's buttons or moves",
		);
		await expect(run("rework")).rejects.toThrow(
			"Gaffer: rework is not allowed in backlog",
		);
		expect(comments()).toEqual([]);
	});

	it("runs a change-request action only with its comment", async () => {
		const { handlers, task, coreTaskId, test, comments } = await taskUnder(
			BOARD_SPEC,
			"security",
		);
		const run = (comment?: string) =>
			handlers.runAction({
				key: task.key,
				version: 1,
				effect: "redo",
				...(comment === undefined ? {} : { comment }),
			});

		await expect(run()).rejects.toThrow("Gaffer: Redo needs a change request");
		expect(comments()).toEqual([]);

		await run("tighten the checks");

		expect(liveCore(test, coreTaskId).effectName).toBe("redo");
		expect(comments()).toEqual([
			[CommentKind.User, "tighten the checks"],
			[CommentKind.System, "Redo by You"],
		]);
	});

	it("refuses a comment on an action that takes none", async () => {
		const { handlers, task, comments } = await taskUnder(BOARD_SPEC, "backlog");

		await expect(
			handlers.runAction({
				key: task.key,
				version: 1,
				effect: "toSecurity",
				comment: "why",
			}),
		).rejects.toThrow("Gaffer: To security takes no comment");
		expect(comments()).toEqual([]);
	});
});

describe("retry", () => {
	it("runs retry under a version without todo", async () => {
		const { handlers, task, coreTaskId, test } = await taskUnder(
			NO_TODO_SPEC,
			"needs_human",
		);

		await handlers.retry({ key: task.key, version: 1 });

		expect(liveCore(test, coreTaskId).effectName).toBe("retry");
	});
});
