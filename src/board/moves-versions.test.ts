import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { BOARD_SPEC } from "../../test/fixtures/version-specs.js";
import { CommentKind } from "../store/index.js";
import { Column } from "./columns.js";
import { boardHandlers } from "./handlers.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const setup = async (stage: string) => {
	current = createVersionedEngine();
	const test = current;
	addVersion(test, BOARD_SPEC);
	const { task, coreTaskId } = await idleTaskIn(test, stage);
	const handlers = boardHandlers(versionedBoard(test).ports);
	const notes = () =>
		test.store
			.listComments(task.id)
			.filter((comment) => comment.kind === CommentKind.System)
			.map((comment) => comment.body);
	const move = (to: string) => handlers.move({ key: task.key, version: 1, to });

	return { test, task, coreTaskId, notes, move };
};

describe("board moves by stage id under a pin", () => {
	it("moves into a custom stage through the action that targets it", async () => {
		const { test, coreTaskId, notes, move } = await setup("backlog");

		await move("security");

		expect(liveCore(test, coreTaskId).effectName).toBe("toSecurity");
		expect(notes()).toEqual(["To security by You"]);
	});

	it("moves out of a custom stage through its stopThen", async () => {
		const { test, coreTaskId, notes, move } = await setup("security");

		await move("backlog");

		expect(liveCore(test, coreTaskId).effectName).toBe("toBacklog");
		expect(notes()).toEqual(["Back to backlog by You"]);
	});

	it("refuses other moves with the step 5 text", async () => {
		const { notes, move } = await setup("security");

		await expect(move("todo")).rejects.toThrow(
			"Gaffer: security → todo is not allowed; use Back to backlog or Redo or Cancel",
		);
		expect(notes()).toEqual([]);
	});

	it("reads a column value as its stage", async () => {
		const { move } = await setup("review");

		await expect(move(Column.NeedsHuman)).rejects.toThrow(
			"Gaffer: review → needs_human is not allowed",
		);
		await expect(move("nowhere")).rejects.toThrow(
			"Gaffer: nowhere is not a stage in flow version 1",
		);
	});
});
