import { describe, expect, it } from "vitest";
import {
	BOARD_SPEC,
	FACES_SPEC,
	RETARGET_SPEC,
} from "../../test/fixtures/version-specs.js";
import { BlockKind } from "../blocks/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { actionKind } from "./action-kind.js";
import { ActionKind } from "./types-action.js";

describe("actionKind", () => {
	it("is Missing for an effect the stage does not list", () => {
		expect(actionKind(KANBAN_SPEC, "todo", "approve")).toBe(ActionKind.Missing);
		expect(actionKind(BOARD_SPEC, "todo", "toSecurity")).toBe(
			ActionKind.Missing,
		);
		expect(actionKind(KANBAN_SPEC, "security", "cancel")).toBe(
			ActionKind.Missing,
		);
	});

	it("is BuiltIn for a kanban action, whatever its label or tone", () => {
		expect(actionKind(KANBAN_SPEC, "review", "rework")).toBe(
			ActionKind.BuiltIn,
		);
		expect(actionKind(FACES_SPEC, "review", "approve")).toBe(
			ActionKind.BuiltIn,
		);
	});

	it("is NeedsComment for a rework block that is not built in", () => {
		expect(actionKind(BOARD_SPEC, "security", "redo")).toBe(
			ActionKind.NeedsComment,
		);
	});

	it("is NeedsComment for an answer block, which takes the person's reply", () => {
		const spec = {
			...KANBAN_SPEC,
			stages: {
				...KANBAN_SPEC.stages,
				needs_human: {
					actions: [
						...(KANBAN_SPEC.stages.needs_human?.actions ?? []),
						"answer",
					],
				},
			},
			effects: {
				...KANBAN_SPEC.effects,
				answer: {
					block: BlockKind.Answer,
					params: { stage: "building" },
					label: "Answer",
				},
			},
		};

		expect(actionKind(spec, "needs_human", "answer")).toBe(
			ActionKind.NeedsComment,
		);
	});

	it("is Plain for any other spec action", () => {
		expect(actionKind(BOARD_SPEC, "backlog", "toSecurity")).toBe(
			ActionKind.Plain,
		);
		expect(actionKind(RETARGET_SPEC, "backlog", "plan")).toBe(ActionKind.Plain);
		expect(actionKind(BOARD_SPEC, "security", "cancel")).toBe(ActionKind.Plain);
	});
});
