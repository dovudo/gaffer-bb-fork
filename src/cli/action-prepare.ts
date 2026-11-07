import { ActionKind, type Prepare } from "../engine/index.js";
import { CommentKind, type Task } from "../store/index.js";
import type { ActionComment, CliDeps } from "./types.js";

// checkedCall's last step for `action` (ADR 0037), in prepareFor's order; BuiltIn and Plain run.
// NeedsComment without `comment` → `Gaffer: <label> needs a change request`; with it, one comment
// {kind: User, authorName: threadId ?? 'cli', threadId} is written and deps.changed() runs. Any other
// kind given `comment` → `Gaffer: <label> takes no comment`.
export const actionPrepare =
	(
		deps: Pick<CliDeps, "store" | "changed">,
		task: Task,
		request: ActionComment,
	): Prepare =>
	async (kind, label) => {
		const { comment, threadId } = request;

		if (kind === ActionKind.NeedsComment && comment === undefined) {
			return `Gaffer: ${label} needs a change request`;
		}

		if (kind !== ActionKind.NeedsComment && comment !== undefined) {
			return `Gaffer: ${label} takes no comment`;
		}

		if (comment !== undefined) {
			deps.store.addComment({
				taskId: task.id,
				kind: CommentKind.User,
				authorName: threadId ?? "cli",
				threadId,
				body: comment,
			});
			deps.changed();
		}

		return undefined;
	};
