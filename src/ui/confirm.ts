import { ButtonId, Tone } from "../board/ui.js";

// Board controls that merge a branch or throw work away, so they take a second press. Stop and revert
// already ask in their own panels (StopConfirm, RevertConfirm), the danger menu in its confirm panels.
export const CONFIRM_BUTTONS: ReadonlySet<ButtonId> = new Set([
	ButtonId.Approve,
	ButtonId.Adopt,
	ButtonId.MarkMerged,
	ButtonId.Cancel,
]);

const MERGES_OR_DROPS = /approve|merge|adopt|cancel|revert|delete|discard/i;

// A spec action that takes a second press: destructive in tone, or named like a merge or a drop.
export const flowNeedsConfirm = (action: { effect: string; tone: Tone }) =>
	action.tone === Tone.Destructive || MERGES_OR_DROPS.test(action.effect);

// How long an armed control waits for the second press.
export const CONFIRM_WINDOW_MS = 5000;

export const confirmLabel = (label: string) => `Точно? ${label}`;
