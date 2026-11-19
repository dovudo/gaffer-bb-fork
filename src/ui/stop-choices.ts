import { type Column, type LayoutAction, STOP_EFFECTS } from "../board/ui.js";
import { buttonFace } from "./button-face.js";
import { FaceTone } from "./face-tone.js";
import { STOP_COLUMNS } from "./stop.js";
import type { StopChoice } from "./types-layout.js";
import { showsStop } from "./visible-buttons.js";

// The kanban stop menu's choices with their literal faces: a verb and what it acts on.
export const STOP_CHOICES: readonly StopChoice[] = [
	{ to: "todo", label: "Stop agent", tone: FaceTone.Default },
	{ to: "backlog", label: "Move to backlog", tone: FaceTone.Default },
	{ to: "canceled", label: "Cancel task", tone: FaceTone.Danger },
];

// The STOP_CHOICES that showsStop keeps, each faced by buttonFace(actions, STOP_EFFECTS[to], choice)
// (ADR 0024). Under kanban: all three, with their literal faces.
export const facedChoices = (
	hiddenEffects: readonly string[],
	actions: readonly LayoutAction[],
): StopChoice[] =>
	STOP_CHOICES.filter((choice) => showsStop(hiddenEffects, choice.to)).map(
		(choice) => ({
			...buttonFace(actions, STOP_EFFECTS[choice.to], choice),
			to: choice.to,
		}),
	);

// True when the stop menu belongs on a task in kanban `column` with a ledger row in `phase`
// (STOP_COLUMNS, or phase merge or resolve, as today) and at least one choice shows. Callers pass
// kanbanColumnOf(stage) after checking it is defined: a custom stage has no stop menu.
export const showsStopActions = (
	column: Column,
	phase: string | null | undefined,
	hiddenEffects: readonly string[],
): boolean =>
	(STOP_COLUMNS.includes(column) || phase === "merge" || phase === "resolve") &&
	STOP_CHOICES.some((choice) => showsStop(hiddenEffects, choice.to));
