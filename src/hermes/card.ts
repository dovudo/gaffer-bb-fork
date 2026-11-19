import { coreTaskOf } from "../engine/index.js";
import type { HermesDeps } from "./deps.js";
import { itemOf } from "./item.js";
import type { HermesCardView } from "./view.js";

// The card of a mirrored task for the panel, or null when the task is not one.
export const cardOf = async (
	deps: Pick<HermesDeps, "store" | "engine">,
	taskId: string,
): Promise<HermesCardView | null> => {
	const link = deps.store.hermesByTask(taskId);
	const item = link ? itemOf(link) : null;
	const task = deps.store.getTaskById(taskId);

	if (!link || !item || !task) {
		return null;
	}

	const engine = deps.engine();
	const core = engine ? await coreTaskOf(engine, taskId) : undefined;

	return {
		sessionId: item.sessionId,
		profile: item.profile,
		source: item.source,
		title: item.title,
		statusLabel: item.statusLabel,
		goal: item.goal,
		done: item.done,
		remaining: item.remaining,
		recommendation: item.recommendation,
		nextMessage: item.nextMessage,
		decisions: item.decisions,
		userActions: item.userActions,
		verified: item.verified,
		followUp: item.followUp,
		snoozedUntil: item.snoozedUntil,
		lastActivityAt: item.lastActivityAt,
		stage: core?.stageName ?? task.stage,
		missing: link.missing,
		error: link.error,
	};
};
