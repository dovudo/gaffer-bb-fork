import { describe, expect, it } from "vitest";
import { SMALL } from "../../test/fixtures/layouts.js";
import { moveConfirm, moveUndo } from "./move-feedback.js";

describe("moveConfirm", () => {
	it("runs a move between columns a person owns at once", () => {
		expect(moveConfirm(SMALL, "TP-6", "backlog", "todo")).toBeNull();
	});

	it("asks before cancelling, with a way out that does not read as the action", () => {
		expect(moveConfirm(SMALL, "TP-6", "todo", "canceled")).toEqual({
			sentence: "TP-6 is cancelled. You can reopen it later.",
			confirm: "Cancel task",
			dismiss: "Keep task",
			destructive: true,
		});
	});

	it("asks before stopping the agent's running work", () => {
		expect(moveConfirm(SMALL, "TP-6", "building", "backlog")).toEqual({
			sentence:
				"The agent stops and its uncommitted work is lost; the branch is kept. TP-6 moves to Backlog.",
			confirm: "Stop and move to Backlog",
			dismiss: "Cancel",
			destructive: true,
		});
		expect(
			moveConfirm(SMALL, "TP-6", "building", "canceled")?.sentence,
		).toMatch(/^The agent stops and TP-6 is cancelled\./);
	});
});

describe("moveUndo", () => {
	it("offers the old column back only between columns a person moves freely", () => {
		expect(moveUndo(SMALL, "backlog", "todo")).toBe("backlog");
		expect(moveUndo(SMALL, "todo", "canceled")).toBe("todo");
		expect(moveUndo(SMALL, "building", "backlog")).toBeNull();
		expect(moveUndo(SMALL, "todo", "todo")).toBeNull();
	});
});
