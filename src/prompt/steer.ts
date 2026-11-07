import { workspaceRules } from "./rules.js";

// Sent to the live build thread when the task re-enters building.
export const steerText = (
	reason: string | null | undefined,
	worktreePath: string,
	branch: string,
) =>
	`Verify failed / changes requested: ${reason ?? "continue the task"}. Fix it in ${worktreePath} and commit. ${workspaceRules(worktreePath, branch)}`;

export const reworkReason = (latestUserComment: string | undefined) =>
	latestUserComment
		? `changes requested: ${latestUserComment}`
		: "changes requested";

export const rebuildReason = (previous: string | null | undefined) =>
	`rebuild with context: ${previous ?? "none"}`;
