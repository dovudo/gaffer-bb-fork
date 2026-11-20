import type { PrStatus } from "../pr/index.js";
import { Stage, type Store, type Task } from "../store/index.js";

// What is wrong with an open pull request that a task can fix, or null: failed checks, a conflict with the base.
export const prProblem = (status: PrStatus, base: string): string | null => {
	const parts = [
		status.failing.length > 0
			? `GitHub checks failed: ${status.failing.join(", ")}`
			: null,
		status.mergeable === "CONFLICTING" ? `conflicts with ${base}` : null,
	].filter((part) => part !== null);

	return parts.length > 0 ? parts.join("; ") : null;
};

// A task in the goal that fixes its pull request; it joins the goal's branch like any other task and starts by
// itself (autostart), so the pull request is updated when it merges.
export const createFixTask = (
	store: Pick<Store, "createTask" | "setStage" | "setAutostart">,
	goal: Pick<Task, "id" | "key" | "projectId">,
	status: PrStatus,
	problem: string,
	branch: string,
	base: string,
): Task => {
	const created = store.createTask({
		projectId: goal.projectId,
		title: `Fix PR #${status.number} of goal ${goal.key}: ${problem}`.slice(
			0,
			200,
		),
		description: [
			`The pull request ${status.url} (${branch} → ${base}) of goal ${goal.key} cannot be merged: ${problem}.`,
			status.mergeable === "CONFLICTING"
				? `Bring ${base} into the goal's work and resolve the conflicts so the pull request merges cleanly.`
				: "Read the failed checks on GitHub (gh pr checks), reproduce them locally and fix the cause.",
			"## Acceptance criteria\n- the pull request's checks pass and it has no conflicts with the base",
		].join("\n\n"),
		parentTaskId: goal.id,
	});
	const task = store.setStage(created.id, Stage.Todo);

	store.setAutostart(task.id, true);

	return task;
};
