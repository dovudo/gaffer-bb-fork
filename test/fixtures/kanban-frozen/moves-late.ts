import { StageName } from "../../../src/flow/index.js";
import { FROZEN_MOVE_EFFECTS } from "./moves-early.js";

// Today's `; use …` suffix of a refused move (notAllowedMessage before ADR 0023), by from stage.
const USE: Readonly<Record<StageName, string>> = {
	[StageName.Backlog]: "Plan or Start or Cancel",
	[StageName.Todo]: "Start or Back to backlog or Cancel",
	[StageName.Claiming]: "Stop or Back to backlog or Cancel",
	[StageName.Building]:
		"Agent done → verify or Stop or Back to backlog or Cancel",
	[StageName.Verifying]: "Stop or Back to backlog or Cancel",
	[StageName.Review]:
		"Approve & merge or Request changes or Rebuild with context or Stop or Back to backlog or Cancel",
	[StageName.Merging]: "",
	[StageName.NeedsHuman]:
		"Try from scratch or Rebuild with context or Adopt branch or Mark merged or Investigate or Cancel",
	[StageName.Done]: "Revert or Reopen",
	[StageName.Canceled]: "Reopen",
};

// The effect today's table picks for the pair, or today's refusal text.
export const frozenMove = (from: StageName, to: StageName) => {
	const effect = FROZEN_MOVE_EFFECTS[from][to];

	if (effect !== undefined) {
		return { ok: true, effect };
	}

	const use = USE[from];

	return {
		ok: false,
		message: `Gaffer: ${from} → ${to} is not allowed${use ? `; use ${use}` : ""}`,
	};
};
