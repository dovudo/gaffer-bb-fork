import { describe, expect, it } from "vitest";
import { frozenColumns } from "../../test/fixtures/kanban-frozen/index.js";
import {
	BOARD_SPEC,
	FACES_SPEC,
	SECURITY_SPEC,
} from "../../test/fixtures/version-specs.js";
import { Tone } from "../flow/index.js";
import {
	ColumnRole,
	DragRule,
	type FlowSpec,
	KANBAN_SPEC,
} from "../spec/index.js";
import { layoutActions, layoutOf } from "./layout.js";

// SECURITY_SPEC without the merging column; its stages keep merging.
const NO_MERGING_COLUMN: FlowSpec = {
	...SECURITY_SPEC,
	columns: SECURITY_SPEC.columns.filter((column) => column.stage !== "merging"),
};

describe("layoutOf", () => {
	it("gives kanban today's columns and no fallback", () => {
		expect(layoutOf(KANBAN_SPEC)).toEqual({
			columns: frozenColumns(),
			fallback: [],
		});
	});

	it("appends a custom column and keeps a kanban column it lacks as fallback", () => {
		const layout = layoutOf(NO_MERGING_COLUMN);

		expect(layout.columns.at(-1)).toEqual({
			stage: "security",
			title: "Security",
			icon: "shield",
			drag: DragRule.Free,
			drop: false,
			role: ColumnRole.Machine,
		});
		expect(layout.fallback).toEqual([
			{
				stage: "merging",
				title: "Merging",
				icon: "git-merge",
				drag: DragRule.Locked,
				drop: false,
				role: ColumnRole.Machine,
			},
		]);
	});
});

describe("layoutActions", () => {
	it("marks every kanban action built in, with no flag and no target", () => {
		for (const stageId of Object.keys(KANBAN_SPEC.stages)) {
			for (const action of layoutActions(KANBAN_SPEC, stageId)) {
				expect(action).toMatchObject({
					builtIn: true,
					needsComment: false,
					relabeled: false,
					retoned: false,
				});
				expect(action).not.toHaveProperty("target");
			}
		}
	});

	it("targets only spec actions that move the task", () => {
		expect(layoutActions(BOARD_SPEC, "backlog").at(-1)).toEqual({
			effect: "toSecurity",
			label: "To security",
			tone: Tone.Secondary,
			builtIn: false,
			needsComment: false,
			relabeled: false,
			retoned: false,
			target: "security",
		});
		expect(layoutActions(BOARD_SPEC, "security")).toMatchObject([
			{ effect: "toBacklog", target: "backlog", builtIn: false },
			{ effect: "redo", needsComment: true, builtIn: false },
			{ effect: "cancel", target: "canceled", builtIn: false },
		]);
	});

	it("flags a changed label or tone against KANBAN_SPEC", () => {
		const [approve] = layoutActions(FACES_SPEC, "review");
		const cancel = layoutActions(FACES_SPEC, "review").at(-1);

		expect(approve).toMatchObject({ builtIn: true, relabeled: true });
		expect(approve?.retoned).toBe(false);
		expect(cancel).toMatchObject({ retoned: true, relabeled: false });
		expect(cancel?.tone).toBe(Tone.Primary);
	});
});
