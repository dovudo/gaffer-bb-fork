import { describe, expect, it } from "vitest";
import { ButtonId } from "../board/ui.js";
import {
	keepsBuiltIn,
	shows,
	showsStop,
	visibleButtons,
} from "./visible-buttons.js";

const ALL = Object.values(ButtonId);

describe("visible buttons", () => {
	it("keeps a control unless one of its effects is hidden", () => {
		expect(keepsBuiltIn([], ["approve"])).toBe(true);
		expect(keepsBuiltIn(["approve"], ["approve"])).toBe(false);
		expect(keepsBuiltIn(["backlog"], ["stop", "backlog"])).toBe(false);
	});

	it("shows every control when nothing is hidden", () => {
		expect(visibleButtons([])).toEqual(ALL);
	});

	it("hides exactly the controls that run a hidden effect", () => {
		expect(visibleButtons(["rework"])).toEqual(
			ALL.filter((id) => id !== ButtonId.RequestChanges),
		);
		expect(visibleButtons(["stop"])).toEqual(
			ALL.filter((id) => id !== ButtonId.Release),
		);
		expect(visibleButtons(["rebuild"])).toEqual(
			ALL.filter(
				(id) => id !== ButtonId.Rebuild && id !== ButtonId.ResolveConflicts,
			),
		);
		expect(shows(["cancel"], ButtonId.Cancel)).toBe(false);
	});

	it("gates each stop choice by its own effect", () => {
		expect(showsStop([], "todo")).toBe(true);
		expect(showsStop(["stop"], "todo")).toBe(false);
		expect(showsStop(["stop"], "backlog")).toBe(true);
		expect(showsStop(["cancel"], "canceled")).toBe(false);
	});
});
