import { actionCommand } from "./action.js";
import { moveCommand } from "./move.js";
import type { CliDeps } from "./types.js";

export const actionCommands = (deps: CliDeps) => ({
	action: actionCommand(deps),
	move: moveCommand(deps),
});
