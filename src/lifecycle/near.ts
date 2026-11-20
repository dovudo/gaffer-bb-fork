import { nearLimit } from "../goal-budget/index.js";
import { CommentKind } from "../store/index.js";
import { formatTokens } from "../ui/tokens.js";
import type { Lifecycle } from "./types.js";

const LEAD = "Израсходовано 80% бюджета";

// At 80% of its budget a task gets one system comment, once per limit; no stop and no push (ADR 0076).
export const warnNear = (
	lifecycle: Lifecycle,
	taskId: string,
	used: number,
	limit: number | null,
) => {
	if (limit === null || !nearLimit(used, limit)) {
		return;
	}

	const of = ` из ${formatTokens(limit)}`;
	const said = lifecycle.store
		.listComments(taskId)
		.some((line) => line.body.startsWith(LEAD) && line.body.endsWith(of));

	if (!said) {
		lifecycle.store.addComment({
			taskId,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `${LEAD}: ${formatTokens(used)}${of}`,
		});
	}
};
