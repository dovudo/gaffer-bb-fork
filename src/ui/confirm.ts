import { ButtonId, Tone } from "../board/ui.js";

// Board controls that merge a branch or throw work away, so they ask in a confirm popover first. Stop and
// revert ask in their own panels (StopConfirm, RevertConfirm), the danger menu in its confirm panels.
export const CONFIRM_BUTTONS: ReadonlySet<ButtonId> = new Set([
	ButtonId.Approve,
	ButtonId.Adopt,
	ButtonId.MarkMerged,
	ButtonId.Cancel,
	ButtonId.Retry,
	ButtonId.Rebuild,
]);

const MERGES_OR_DROPS = /approve|merge|adopt|cancel|revert|delete|discard/i;

// A spec action that asks first: destructive in tone, or named like a merge or a drop.
export const flowNeedsConfirm = (action: { effect: string; tone: Tone }) =>
	action.tone === Tone.Destructive || MERGES_OR_DROPS.test(action.effect);

// Actions that close the task or throw its branch away; the panel's Flow actions ask for them too.
const CLOSES_OR_RESTARTS: ReadonlySet<string> = new Set([
	"accept",
	"retry",
	"rebuild",
	"epicDone",
]);

// Whether a Flow action asks first: flowNeedsConfirm, or it closes the task or redoes its work.
export const actionNeedsConfirm = (action: {
	effect: string;
	tone: Tone;
	needsComment?: boolean;
}) =>
	!action.needsComment &&
	(flowNeedsConfirm(action) || CLOSES_OR_RESTARTS.has(action.effect));
