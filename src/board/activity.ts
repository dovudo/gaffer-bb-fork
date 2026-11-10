import { CommentKind } from "../store/index.js";
import { ALL_TRACKER_ID } from "./all-tracker.js";
import type { ActivityEvent } from "./schema-row.js";
import type { BoardPorts } from "./types.js";

const LIMIT = 200;
const ACTORS: Record<CommentKind, ActivityEvent["actor"]> = {
	[CommentKind.User]: "you",
	[CommentKind.Agent]: "agent",
	[CommentKind.System]: "gaffer",
};

// The newest LIMIT comments of one project, or of every active project for the virtual tracker.
export const activityOf = (
	ports: BoardPorts,
	trackerId: string,
): ActivityEvent[] =>
	ports.store
		.listTasks(
			trackerId === ALL_TRACKER_ID
				? { activeProjects: true }
				: { projectId: trackerId },
		)
		.flatMap((task) =>
			ports.store.listComments(task.id).map((comment) => ({ task, comment })),
		)
		.sort(
			(left, right) =>
				right.comment.createdAt.localeCompare(left.comment.createdAt) ||
				right.comment.id - left.comment.id,
		)
		.slice(0, LIMIT)
		.map(({ task, comment }) => ({
			taskKey: task.key,
			title: task.title,
			at: Date.parse(comment.createdAt),
			event: comment.kind === CommentKind.System ? "gaffer" : "comment",
			actor: ACTORS[comment.kind],
			text: comment.body.split("\n")[0] ?? "",
		}));
