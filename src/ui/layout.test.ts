import { describe, expect, it } from "vitest";
import { CUSTOM, row, SMALL, toSecurity } from "../../test/fixtures/layouts.js";
import { canDragIn, isMachineIn, titleOf } from "./layout.js";
import { humanMoveIn } from "./layout-drop.js";

describe("layout rules", () => {
	it("reads titles, falling back to the stage id", () => {
		expect(titleOf(SMALL, "needs_human")).toBe("Needs human");
		expect(titleOf(SMALL, "security")).toBe("security");
	});

	it("drives every column whose drag rule is not free", () => {
		expect(isMachineIn(SMALL, "building")).toBe(true);
		expect(isMachineIn(SMALL, "merging")).toBe(true);
		expect(isMachineIn(SMALL, "todo")).toBe(false);
		expect(isMachineIn(SMALL, "security")).toBe(false);
	});

	it("drags out of free and stop columns, never locked, locked or stopping cards", () => {
		const free = { locked: false };

		expect(canDragIn(SMALL, "todo", free)).toBe(true);
		expect(canDragIn(SMALL, "building", free)).toBe(true);
		expect(canDragIn(SMALL, "merging", free)).toBe(false);
		expect(canDragIn(CUSTOM, "deploy", free)).toBe(false);
		expect(canDragIn(SMALL, "todo", { locked: true })).toBe(false);
		expect(canDragIn(SMALL, "todo", { locked: false, stopping: true })).toBe(
			false,
		);
	});

	it("drops into a drop column between kanban stages", () => {
		expect(humanMoveIn(SMALL, "todo", "backlog", row([]))).toEqual({
			stage: "backlog",
		});
		expect(humanMoveIn(SMALL, "building", "canceled", row([]))).toEqual({
			stage: "canceled",
		});
		expect(humanMoveIn(SMALL, "todo", "todo", row([]))).toBeNull();
		expect(humanMoveIn(SMALL, "todo", "building", row([]))).toBeNull();
		expect(humanMoveIn(SMALL, "merging", "backlog", row([]))).toBeNull();
	});

	it("drops into the target of a row action, drop column or not", () => {
		expect(humanMoveIn(CUSTOM, "backlog", "security", row(toSecurity))).toEqual(
			{
				stage: "security",
			},
		);
		expect(humanMoveIn(CUSTOM, "backlog", "security", row([]))).toBeNull();
		expect(
			humanMoveIn(CUSTOM, "deploy", "security", row(toSecurity)),
		).toBeNull();
	});

	it("takes no task from a custom stage into a drop column without an action", () => {
		expect(humanMoveIn(CUSTOM, "security", "backlog", row([]))).toBeNull();
		expect(
			humanMoveIn(CUSTOM, "security", "backlog", row([{ target: "backlog" }])),
		).toEqual({ stage: "backlog" });
	});
});
