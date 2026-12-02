// Which stage actions send the agent a text, and the text an option of the brief sends when its message is empty.
import type { LayoutAction } from "../board/ui.js";

const REWORK = "rework";

// A spec action fed by a comment (needsComment), or the built-in rework: the layout marks it as taking none, yet
// its own RPC (requestChanges) refuses an empty change request.
export const commentNeeded = (
	action: Pick<LayoutAction, "effect" | "builtIn" | "needsComment">,
) => action.needsComment || (action.builtIn && action.effect === REWORK);

// The change request of an option whose brief left the message empty (a brief written before the briefer knew
// the built-in rework takes text): the option's own words, so the action never goes without one.
export const optionComment = (option: { label: string; outcome: string }) =>
	`${option.label}: ${option.outcome}`;
