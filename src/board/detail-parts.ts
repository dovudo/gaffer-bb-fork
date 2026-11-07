import { StageName } from "../flow/index.js";
import type { Comment, Store, Task } from "../store/index.js";
import { CommentKind } from "../store/index.js";
import { type CoreTask, stageOf } from "./engine-tasks.js";
import type { TaskDetail } from "./schema-detail.js";

const ACTORS: Record<CommentKind, "human" | "agent" | "gaffer"> = {
	[CommentKind.User]: "human",
	[CommentKind.Agent]: "agent",
	[CommentKind.System]: "gaffer",
};

export const commentView = (comment: Comment) => ({
	id: String(comment.id),
	actor: ACTORS[comment.kind],
	authorName: comment.authorName,
	threadId: comment.threadId,
	body: comment.body,
	createdAt: Date.parse(comment.createdAt),
});

export const threadOf = (
	store: Store,
	task: Task,
	core: CoreTask | undefined,
) => {
	const threads = store.listTaskThreads(task.id);
	const threadId = core?.data.threadId ?? threads.at(-1)?.threadId;
	const known = threads.find((thread) => thread.threadId === threadId);

	return threadId
		? {
				id: threadId,
				title: known?.title ?? null,
				startedAt: known ? Date.parse(known.attachedAt) : null,
			}
		: null;
};

export const revertOf = (core: CoreTask | undefined): TaskDetail["revert"] => {
	const mergedSha = core?.data.mergedSha;

	if (stageOf(core) !== StageName.Done || !mergedSha) {
		return { state: "unavailable", range: null, reason: null, sha: null };
	}

	return {
		state: "available",
		range: { base: core?.data.baseSha ?? "", tip: mergedSha },
		reason: null,
		sha: null,
	};
};
