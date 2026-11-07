import { describe, expect, it } from "vitest";
import {
	CUSTOM,
	NARROW,
	row,
	SMALL,
	toSecurity,
} from "../../test/fixtures/layouts.js";
import { moveRefusalIn } from "./layout-refusal.js";
import { MERGING_REFUSAL } from "./stop.js";

describe("moveRefusalIn", () => {
	it("has nothing to say for an accepted drop, the same column or a stop column", () => {
		expect(moveRefusalIn(SMALL, "todo", "backlog", row([]))).toBeNull();
		expect(moveRefusalIn(SMALL, "todo", "todo", row([]))).toBeNull();
		expect(moveRefusalIn(SMALL, "building", "done", row([]))).toBeNull();
	});

	it("explains a locked column", () => {
		expect(moveRefusalIn(SMALL, "merging", "todo", row([]))).toBe(
			MERGING_REFUSAL,
		);
		expect(moveRefusalIn(CUSTOM, "deploy", "todo", row([]))).toBe(
			"Deploy is driven by gaffer; it cannot be moved.",
		);
	});

	it("keeps the done and needs-human texts", () => {
		expect(moveRefusalIn(SMALL, "todo", "done", row([]))).toBe(
			"Done is reached only by merging; gaffer moves the task there.",
		);
		expect(moveRefusalIn(SMALL, "todo", "needs_human", row([]))).toBe(
			"Gaffer flags tasks that need a person; you cannot drop one here.",
		);
	});

	it("names the drop columns in layout order", () => {
		expect(moveRefusalIn(SMALL, "todo", "building", row([]))).toBe(
			"Building is driven by gaffer; drop into Backlog, Todo or Canceled.",
		);
		expect(moveRefusalIn(NARROW, "backlog", "building", row(toSecurity))).toBe(
			"Building is driven by gaffer; drop into Backlog or Security.",
		);
	});

	it("names a row action's target, or says no column takes the task", () => {
		expect(
			moveRefusalIn(CUSTOM, "security", "todo", row([{ target: "done" }])),
		).toBe("Todo does not accept this task; drop into Done.");
		expect(moveRefusalIn(CUSTOM, "security", "building", row([]))).toBe(
			"Building is driven by gaffer; no column accepts this task.",
		);
		expect(moveRefusalIn(CUSTOM, "backlog", "security", row([]))).toBe(
			"Security does not accept this task; drop into Backlog, Todo or Canceled.",
		);
		expect(
			moveRefusalIn(CUSTOM, "backlog", "security", row(toSecurity)),
		).toBeNull();
	});
});
