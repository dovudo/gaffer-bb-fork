import { describe, expect, it } from "vitest";
import { Tone } from "../board/ui.js";
import { collapsedPref, collapseKey, isCollapsedMap } from "./collapsed.js";
import { flowActions } from "./flow-actions.js";
import { kanbanColumnOf } from "./stage-column.js";

describe("collapsed columns", () => {
	it("keys kanban stages by their column value, custom stages by id", () => {
		expect(collapseKey("needs_human")).toBe("needsHuman");
		expect(collapseKey("todo")).toBe("todo");
		expect(collapseKey("security")).toBe("security");
	});

	it("reads a stored choice as an own key only", () => {
		const pref = { needsHuman: true, security: false };

		expect(collapsedPref(pref, "needs_human")).toBe(true);
		expect(collapsedPref(pref, "security")).toBe(false);
		expect(collapsedPref(pref, "todo")).toBeUndefined();
		expect(collapsedPref(pref, "constructor")).toBeUndefined();
	});

	it("accepts only an object of booleans", () => {
		expect(isCollapsedMap({ todo: true })).toBe(true);
		expect(isCollapsedMap({ todo: "yes" })).toBe(false);
		expect(isCollapsedMap([])).toBe(false);
		expect(isCollapsedMap(null)).toBe(false);
	});
});

describe("per-row kanban visuals", () => {
	it("give a custom stage no kanban column", () => {
		expect(kanbanColumnOf({ stage: "security" })).toBeUndefined();
		expect(kanbanColumnOf({ stage: "needs_human" })).toBe("needsHuman");
	});

	it("list only spec-only actions under Flow actions", () => {
		const action = {
			label: "x",
			tone: Tone.Secondary,
			needsComment: false,
			relabeled: false,
			retoned: false,
		};

		expect(
			flowActions([
				{ ...action, effect: "plan", builtIn: true },
				{ ...action, effect: "triage", builtIn: false },
			]).map((item) => item.effect),
		).toEqual(["triage"]);
	});
});
