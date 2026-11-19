import { describe, expect, it } from "vitest";
import { Column, type LayoutAction, Tone } from "../board/ui.js";
import { FaceTone } from "./face-tone.js";
import {
	facedChoices,
	STOP_CHOICES,
	showsStopActions,
} from "./stop-choices.js";

const cancel = (fields: Partial<LayoutAction>): LayoutAction => ({
	effect: "cancel",
	label: "Drop",
	tone: Tone.Primary,
	builtIn: true,
	needsComment: false,
	relabeled: false,
	retoned: false,
	...fields,
});

describe("stop choices", () => {
	it("offers today's three choices under kanban", () => {
		expect(facedChoices([], [])).toEqual(STOP_CHOICES);
		expect(STOP_CHOICES.map((choice) => choice.label)).toEqual([
			"Stop agent",
			"Move to backlog",
			"Cancel task",
		]);
	});

	it("drops a hidden choice and faces a changed one", () => {
		expect(facedChoices(["backlog"], []).map((choice) => choice.to)).toEqual([
			"todo",
			"canceled",
		]);
		expect(
			facedChoices([], [cancel({ relabeled: true, retoned: true })]).at(-1),
		).toEqual({ to: "canceled", label: "Drop", tone: FaceTone.Primary });
	});

	it("shows the menu where it does today, and not once every choice is hidden", () => {
		expect(showsStopActions(Column.Building, null, [])).toBe(true);
		expect(showsStopActions(Column.Merging, "merge", [])).toBe(true);
		expect(showsStopActions(Column.Todo, null, [])).toBe(false);
		expect(
			showsStopActions(Column.Building, null, ["stop", "backlog", "cancel"]),
		).toBe(false);
		expect(showsStopActions(Column.Building, null, ["stop"])).toBe(true);
	});
});
