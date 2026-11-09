import { resumeWithLimit } from "../engine/index.js";
import { detailByKey, requireTaskByKey } from "./detail.js";
import { sayBy } from "./effect-run.js";
import { requireEngine } from "./guard.js";
import type { ContinueBudgetInput } from "./input-types.js";
import type { WriteResult } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

// "Continue with a new limit" (ADR 0044): for a task the token budget stopped, sets its own limit and sends
// it back to the stage it was stopped in. A refusal (not stopped by the budget, limit not above the use) throws.
export const budgetActions = (ports: BoardPorts) => ({
	continueBudget: async (input: ContinueBudgetInput): Promise<WriteResult> => {
		const task = requireTaskByKey(ports, input.key);
		const result = await resumeWithLimit(
			requireEngine(ports),
			task.id,
			input.limit,
		);

		if (!result.ok) {
			throw new Error(result.reason);
		}

		sayBy(ports, task, `Continued with a token limit of ${input.limit}`);

		return { ok: true, detail: await detailByKey(ports, input.key) };
	},
});
