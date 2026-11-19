import type { LayoutAction, LayoutColumn, StopEffects } from "../board/ui.js";
import type { FaceTone } from "./face-tone.js";

// A board or list group: one layout column (or an appended one) and its rows, newest first.
export interface StageGroup<Row = unknown> {
	column: LayoutColumn;
	rows: Row[];
}

// What the drop rules read from the dragged row's actions.
export type TargetAction = Pick<LayoutAction, "target">;

// What the drop rules read from the dragged row: its actions' targets, its hidden effects, the kanban
// stages its pin lacks, and whether it mirrors a Hermes card (then only that card moves it, ADR 0071).
export interface DropRow {
	actions: readonly TargetAction[];
	hiddenEffects: readonly string[];
	missingStages: readonly string[];
	hermesCard?: boolean | undefined;
}

// The three tones a spec Tone maps to (SPEC_BUTTON_TONE); a subset of the literal tones a control keeps.
export type SpecFaceTone =
	| FaceTone.Primary
	| FaceTone.Default
	| FaceTone.Danger;

// The text and tone a control shows; `tone` is any app button tone.
export interface Face {
	label: string;
	tone: FaceTone;
}

// The persisted 'collapsedColumns' map, keyed by collapseKey(stage); every value is a boolean.
export type CollapsedMap = Readonly<Record<string, boolean>>;

// Where a stop choice sends the task, keyed like stopInput.to.
export type StopTarget = keyof StopEffects;

// One stop menu choice: STOP_CHOICES, faced by facedChoices.
export interface StopChoice extends Face {
	to: StopTarget;
}
