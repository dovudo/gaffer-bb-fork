import type { CallResult } from "./types-state.js";

// How a stage's action reaches the board: not listed, a kanban button or move, a spec action that needs
// a change request (a rework block), or any other spec action.
export enum ActionKind {
	Missing = "missing",
	BuiltIn = "builtIn",
	NeedsComment = "needsComment",
	Plain = "plain",
}

// A checked call's last step before the submit: undefined to go on, or a refusal reason.
export type Prepare = (
	kind: ActionKind,
	label: string,
) => Promise<string | undefined>;

// A checked call's answer, with the pinned label of the effect when it ran.
export type CheckedResult =
	| (Extract<CallResult, { ok: true }> & { label: string })
	| Extract<CallResult, { ok: false }>;

// The board move's effect under the pinned spec, or the refusal text (ADR 0023).
export type MoveDecision =
	| { ok: true; effect: string }
	| { ok: false; message: string };
