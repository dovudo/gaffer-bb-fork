import { describe, expect, it } from "vitest";
import { hiddenEffects } from "../../src/board/hidden-effects.js";
import { layoutActions } from "../../src/board/layout.js";
import { ButtonId, Column } from "../../src/board/ui.js";
import { type FlowSpec, KANBAN_SPEC } from "../../src/spec/index.js";
import {
	buttonFace,
	FaceTone,
	facedChoices,
	STOP_CHOICES,
	showsStopActions,
	visibleButtons,
} from "../../src/ui/index.js";
import type { Pinned } from "../../src/versions/index.js";
import { kanban } from "../fixtures/spec-helpers.js";
import {
	BOARD_SPEC,
	FACES_SPEC,
	SOFT_CANCEL_SPEC,
} from "../fixtures/version-specs.js";

const ALL = Object.values(ButtonId);
const pinnedTo = (spec: FlowSpec): Pinned => ({
	ok: true,
	pin: 1,
	version: 1,
	spec,
});

const UNREADABLE: Pinned = { ok: false, reason: "flow version 1 is invalid" };

// KANBAN with `effect` taken out of `stageId`'s actions.
const without = (stageId: string, effect: string): FlowSpec => {
	const spec = kanban();
	const actions = spec.stages[stageId]?.actions ?? [];

	return {
		...spec,
		stages: {
			...spec.stages,
			[stageId]: { actions: actions.filter((name) => name !== effect) },
		},
	};
};

// What a task in `stageId` under `pinned` shows: its buttons and its stop choices.
const controls = (pinned: Pinned, stageId: string) => {
	const hidden = hiddenEffects(pinned, stageId);
	const actions = pinned.ok ? layoutActions(pinned.spec, stageId) : [];

	return {
		buttons: visibleButtons(hidden),
		choices: facedChoices(hidden, actions).map((choice) => choice.to),
		hidden,
		actions,
	};
};

describe("gated buttons", () => {
	it("leave every kanban stage as today", () => {
		for (const stageId of Object.keys(KANBAN_SPEC.stages)) {
			const shown = controls(pinnedTo(KANBAN_SPEC), stageId);

			expect(shown.buttons).toEqual(ALL);
			expect(shown.choices).toEqual(STOP_CHOICES.map((choice) => choice.to));
			expect(
				shown.actions.filter(
					(action) =>
						!action.builtIn ||
						action.relabeled ||
						action.retoned ||
						action.target !== undefined,
				),
			).toEqual([]);
		}
	});

	it.each([
		["review", "approve", [ButtonId.Approve]],
		["needs_human", "retry", [ButtonId.Retry]],
		["review", "rework", [ButtonId.RequestChanges]],
		["needs_human", "cancel", [ButtonId.Cancel]],
	])("removing %s's %s hides exactly %s", (stageId, effect, gone) => {
		expect(
			controls(pinnedTo(without(stageId, effect)), stageId).buttons,
		).toEqual(ALL.filter((id) => !gone.includes(id)));
	});

	it("removing one stop target hides exactly its choice", () => {
		const shown = controls(
			pinnedTo(without("building", "backlog")),
			"building",
		);

		expect(shown.choices).toEqual(["todo", "canceled"]);
		expect(shown.buttons).not.toContain(ButtonId.Release);
	});

	it("a changed cancel hides Cancel and the Cancel choice", () => {
		const shown = controls(pinnedTo(SOFT_CANCEL_SPEC), "review");

		expect(shown.buttons).toEqual(ALL.filter((id) => id !== ButtonId.Cancel));
		expect(shown.choices).toEqual(["todo", "backlog"]);
	});

	it("a relabeled approve and a retoned cancel change their faces", () => {
		const { actions } = controls(pinnedTo(FACES_SPEC), "review");
		const literal = { label: "Approve", tone: FaceTone.Success };

		expect(buttonFace(actions, "approve", literal)).toEqual({
			label: "Ship it",
			tone: FaceTone.Success,
		});
		expect(controls(pinnedTo(FACES_SPEC), "review").choices).toHaveLength(3);
		expect(facedChoices([], actions).at(-1)?.tone).toBe(FaceTone.Primary);
	});

	it("a custom stage shows no button and no stop menu, readable pin or not", () => {
		for (const pinned of [pinnedTo(BOARD_SPEC), UNREADABLE]) {
			const shown = controls(pinned, "security");

			expect(shown.buttons).toEqual([]);
			expect(shown.choices).toEqual([]);
		}
	});

	it("an unreadable kanban pin hides the stage's controls and its stop menu", () => {
		const hidden = hiddenEffects(UNREADABLE, "building");

		expect(showsStopActions(Column.Building, null, hidden)).toBe(false);
	});
});
