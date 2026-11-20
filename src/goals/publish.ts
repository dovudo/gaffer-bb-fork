import type { Git } from "../git/index.js";
import { preflight, pushBranch } from "../pr/index.js";
import { CommentKind, type Store } from "../store/index.js";
import { finishedPrint, goalPrBody } from "./body.js";
import { goalChildren, goalText } from "./children.js";
import { ensureGoalPr } from "./publish-pr.js";
import { readGoal, savePrStatus, updateGoal } from "./record.js";

export type PublishStore = Pick<
	Store,
	| "getTaskById"
	| "listTasks"
	| "getSettings"
	| "getPlanData"
	| "getGoalBranch"
	| "saveGoalState"
	| "getPrStatus"
	| "savePrStatus"
	| "addComment"
>;

export type PublishPorts = { store: PublishStore; git: Git; now: () => number };

const say = (store: PublishStore, goalId: string, body: string) =>
	store.addComment({
		taskId: goalId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body,
	});

// Pushes the goal's branch and keeps its one draft pull request with a fresh checklist (ADR 0075). A failure
// never touches a task: the goal keeps the reason as a note (said once in its comments) and is tried again when
// another task finishes or a person presses «Повторить».
export const publishGoal = async (
	ports: PublishPorts,
	goalId: string,
	signal: AbortSignal,
): Promise<{ ok: true } | { error: string }> => {
	const { store, git } = ports;
	const goal = store.getTaskById(goalId);
	const record = readGoal(store, goalId);

	if (!goal || !record) {
		return { error: `goal ${goalId} has no branch` };
	}

	const children = goalChildren(store, goal);
	const print = finishedPrint(children);
	const settings = store.getSettings(goal.projectId);
	const cwd = record.state.repoPath;
	const work = async () => {
		if (!cwd) {
			return { error: "no task of the goal has started yet" };
		}

		const ready = await preflight(
			git,
			cwd,
			settings.remote,
			record.branch,
			signal,
		);

		if ("error" in ready) {
			return ready;
		}

		const pushed = await pushBranch(
			git,
			cwd,
			settings.remote,
			record.branch,
			signal,
		);

		if ("error" in pushed) {
			return pushed;
		}

		return ensureGoalPr(
			git,
			cwd,
			record.state.pr,
			{
				base: settings.base,
				branch: record.branch,
				title: goal.title,
				body: goalPrBody(
					{ key: goal.key, text: goalText(store, goal) },
					children,
				),
			},
			signal,
		);
	};
	const done = await work().catch((error: unknown) => ({
		error: String(error),
	}));
	const at = ports.now();

	if ("error" in done) {
		updateGoal(
			store,
			goalId,
			(state) => ({ ...state, failedPrint: print, note: done.error }),
			at,
		);

		if (record.state.note !== done.error) {
			say(
				store,
				goalId,
				`Gaffer: could not publish the goal's branch ${record.branch}: ${done.error}`,
			);
		}

		return done;
	}

	const { status, opened } = done;

	savePrStatus(store, goalId, status, at);
	updateGoal(
		store,
		goalId,
		(state) => ({
			...state,
			pr: { number: status.number, url: status.url },
			syncedPrint: print,
			failedPrint: null,
			note: null,
		}),
		at,
	);

	if (opened) {
		say(
			store,
			goalId,
			`Gaffer: opened draft PR #${status.number} ${record.branch} → ${settings.base}: ${status.url}`,
		);
	}

	return { ok: true };
};
