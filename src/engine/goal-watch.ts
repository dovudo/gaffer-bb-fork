import {
	finishedPrint,
	goalChildren,
	publishGoal,
	readGoal,
	savePrStatus,
	updateGoal,
} from "../goals/index.js";
import { viewStatus } from "../pr/index.js";
import { CommentKind, Stage } from "../store/index.js";
import { CHANGED_CHANNEL } from "./call.js";
import { finishGoal } from "./goal-finish.js";
import { publishesGoal } from "./goal-publishes.js";
import type { Engine, PrWatch } from "./types.js";

const PUBLISH_TIMEOUT_MS = 120_000;
const VIEW_TIMEOUT_MS = 30_000;

// When each goal's pull request was last asked about; a restart asks once more right away.
export type GoalWatchState = { checkedAt: Map<string, number> };

export const goalWatchState = (): GoalWatchState => ({ checkedAt: new Map() });

// Asks GitHub about the goal's pull request and acts on it: merged closes the goal, closed unmerged is said once
// (the card goes to Needs you by its phase), reopened forgets that.
export const refreshGoalPr = async (
	engine: Engine,
	watch: PrWatch,
	goalId: string,
) => {
	const record = readGoal(engine.store, goalId);
	const cwd = record?.state.repoPath;

	if (!record?.state.pr || !cwd) {
		return;
	}

	const git = watch.git(goalId);
	const status = await viewStatus(
		git,
		cwd,
		String(record.state.pr.number),
		AbortSignal.timeout(VIEW_TIMEOUT_MS),
	);

	if (status === null || "error" in status) {
		engine.onError(
			new Error(
				`goal PR check: ${status === null ? `PR #${record.state.pr.number} not found` : status.error}`,
			),
		);

		return;
	}

	if (savePrStatus(engine.store, goalId, status, watch.now())) {
		engine.publish(CHANGED_CHANNEL, {});
	}

	if (status.state === "MERGED") {
		await finishGoal(engine, goalId, status, git);

		return;
	}

	const closed = status.state === "CLOSED";

	if (closed !== record.state.closedNoted) {
		updateGoal(
			engine.store,
			goalId,
			(state) => ({ ...state, closedNoted: closed }),
			watch.now(),
		);

		if (closed) {
			engine.store.addComment({
				taskId: goalId,
				kind: CommentKind.System,
				authorName: "Gaffer",
				body: `Gaffer: PR #${status.number} was closed on GitHub without merging; the goal waits for your decision`,
			});
		}

		engine.publish(CHANGED_CHANNEL, {});
	}
};

// One pass over the published goals: a goal whose set of finished tasks changed since it was last published
// pushes its branch and keeps its draft pull request (failures stay as the goal's note and wait for the next
// finished task or «Повторить»); an open pull request is asked about at most every `pollSeconds`.
export const watchGoals = async (engine: Engine, state: GoalWatchState) => {
	const watch = engine.prWatch;

	if (!watch) {
		return;
	}

	const config = await watch.config();

	for (const row of engine.store.listGoalBranches()) {
		const goal = engine.store.getTaskById(row.goalId);

		if (
			!goal ||
			goal.stage === Stage.Done ||
			goal.stage === Stage.Canceled ||
			!publishesGoal(engine, goal.id)
		) {
			continue;
		}

		const record = readGoal(engine.store, goal.id);
		const print = finishedPrint(goalChildren(engine.store, goal));

		if (
			record &&
			print !== "" &&
			print !== record.state.syncedPrint &&
			print !== record.state.failedPrint
		) {
			const ports = {
				store: engine.store,
				git: watch.git(goal.id),
				now: watch.now,
			};

			await publishGoal(
				ports,
				goal.id,
				AbortSignal.timeout(PUBLISH_TIMEOUT_MS),
			);
			engine.publish(CHANGED_CHANNEL, {});
		}

		const now = watch.now();
		const last = state.checkedAt.get(goal.id) ?? 0;

		if (config.pollSeconds > 0 && now - last >= config.pollSeconds * 1000) {
			state.checkedAt.set(goal.id, now);
			await refreshGoalPr(engine, watch, goal.id).catch(engine.onError);
		}
	}
};
