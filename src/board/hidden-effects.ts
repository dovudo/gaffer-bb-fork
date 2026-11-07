import { builtIn } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";
import { stageOf } from "../versions/index.js";
import { BUTTON_EFFECTS } from "./button-effects.js";

const CONTROL_EFFECTS = [...new Set(Object.values(BUTTON_EFFECTS).flat())];

// The effects whose hard-coded controls a task in `stageId` must not show (ADR 0024). A KANBAN_SPEC
// stage: the effects its KANBAN_SPEC stage or its pinned stage lists that are not builtIn under the pin,
// so a removed, changed or newly listed effect hides its control; all kanban effects of the stage when
// the pin is unreadable (kanban: []). A stage KANBAN_SPEC lacks, readable pin or not: every effect of
// BUTTON_EFFECTS, so no legacy control shows and its actions run only through Flow actions.
export const hiddenEffects = (pinned: Pinned, stageId: string): string[] => {
	const kanban = stageOf(KANBAN_SPEC, stageId)?.actions;

	if (kanban === undefined) {
		return [...CONTROL_EFFECTS];
	}

	if (!pinned.ok) {
		return [...kanban];
	}

	const listed = stageOf(pinned.spec, stageId)?.actions ?? [];

	return [...new Set([...kanban, ...listed])].filter(
		(effect) => !builtIn(pinned.spec, stageId, effect),
	);
};
