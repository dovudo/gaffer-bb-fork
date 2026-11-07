import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { NO_TODO_SPEC, V1_SPEC } from "../../test/fixtures/version-specs.js";
import { createTask } from "./create.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const created = async (spec: unknown, engineUp = true) => {
	current = createVersionedEngine();
	const test = current;
	const board = versionedBoard(test);
	board.state.up = engineUp;

	if (typeof spec === "string") {
		test.store.addFlowVersion(test.project.id, spec);
	} else {
		addVersion(test, spec);
	}

	const detail = await createTask(board.ports, {
		tracker: test.project.id,
		title: "New",
		status: "todo",
	});
	const task = test.store.getTaskByKey("ABC-1");
	const comments = task ? test.store.listComments(task.id) : [];

	return { detail, task, comments: comments.map((comment) => comment.body) };
};

describe("createTask in todo under versions", () => {
	it("lands in todo when the task's own version has it", async () => {
		const { task, comments } = await created(V1_SPEC);

		expect(task?.stage).toBe("todo");
		expect(comments).toEqual([]);
	});

	it("stays in backlog with a comment when the version has no todo, with or without the engine", async () => {
		for (const engineUp of [true, false]) {
			const { task, comments } = await created(NO_TODO_SPEC, engineUp);

			expect(task?.stage).toBe("backlog");
			expect(comments).toEqual([
				"Gaffer: todo is not in flow version 1; the task stays in backlog",
			]);
			current?.reset();
		}
	});

	it("stays in backlog with the reason of an unreadable version", async () => {
		const { task, comments } = await created("{");

		expect(task?.stage).toBe("backlog");
		expect(comments).toEqual([
			expect.stringMatching(
				/^Gaffer: flow version 1 of project .* is invalid: .*; the task stays in backlog$/,
			),
		]);
	});
});
