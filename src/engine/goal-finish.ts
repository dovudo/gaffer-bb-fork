import type { Git } from "../git/index.js";
import { forwardBase, readGoal } from "../goals/index.js";
import { PlanStatus, readRecord, updateRecord } from "../plan/index.js";
import type { PrStatus } from "../pr/index.js";
import { CommentKind } from "../store/index.js";
import { CHANGED_CHANNEL, callEffect } from "./call.js";
import { EPIC_DONE } from "./schedule.js";
import type { Engine } from "./types.js";

const FORWARD_TIMEOUT_MS = 60_000;

// The goal's pull request merged (by Gaffer or by hand on GitHub): the goal closes through its own action, its
// plan is finished, and the project's base in the server's repository catches up by fast-forward (ADR 0075).
// A refused close (the goal is not in its goal stage) is reported and tried again on the next check.
export const finishGoal = async (
	engine: Engine,
	goalId: string,
	status: PrStatus,
	git: Git,
): Promise<boolean> => {
	const goal = engine.store.getTaskById(goalId);
	const record = readGoal(engine.store, goalId);

	if (!goal || !record) {
		return false;
	}

	const closed = await callEffect(engine, goalId, EPIC_DONE);

	if (!closed.ok) {
		engine.onError(
			new Error(
				`goal ${goal.key}: PR #${status.number} merged, but the goal did not close: ${closed.reason}`,
			),
		);

		return false;
	}

	if (readRecord(engine.store, goalId)) {
		updateRecord(engine.store, goalId, (current) => ({
			...current,
			status: PlanStatus.Finished,
		}));
	}

	const settings = engine.store.getSettings(goal.projectId);
	const repoPath = record.state.repoPath;
	const forwarded = repoPath
		? await forwardBase(
				git,
				repoPath,
				settings,
				AbortSignal.timeout(FORWARD_TIMEOUT_MS),
			).catch(
				(error: unknown) =>
					`${settings.base} was not fast-forwarded: ${String(error)}`,
			)
		: null;

	engine.store.addComment({
		taskId: goalId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body: `Gaffer: PR #${status.number} (${record.branch} → ${settings.base}) is merged; the goal is done.${forwarded ? ` ${forwarded}.` : ""}`,
	});
	engine.publish(CHANGED_CHANNEL, {});

	return true;
};
