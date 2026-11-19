import { coreTaskOf } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import { limitOf, overBudget, taskTokens } from "../usage/index.js";
import { requireEngine } from "./guard.js";
import { projectBudget } from "./token-fields.js";
import type { BoardPorts } from "./types.js";

// A rebuild of a task the token budget stopped, while it is still over: the new round would stop again at
// once (OC-7). Refused with the way out; null when the rebuild may run.
export const rebuildRefusal = async (
	ports: BoardPorts,
	taskId: string,
	projectId: string,
): Promise<string | null> => {
	const engine = requireEngine(ports);
	const core = await coreTaskOf(engine, taskId);

	if (core?.stageName !== StageName.NeedsHuman || !core.data.budgetStage) {
		return null;
	}

	const used = taskTokens(ports.store, taskId);
	const limit = limitOf(core.data.tokenLimit, projectBudget(ports, projectId));

	return overBudget(used, limit)
		? `Gaffer: the token budget stopped this task (${used} of ${limit} tokens used), so a rebuild would stop again at once. Use "Raise the budget and continue", or "Continue with new limit" under Tokens.`
		: null;
};
