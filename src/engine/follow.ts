import type { Task as CoreTask } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { CommentKind, Stage, type Task } from "../store/index.js";
import type { Engine } from "./types.js";

export const storeStageOf = (name: string) =>
	Object.values(Stage).find((stage) => stage === name);

// The core's stage is the truth; the store copy and its system comment follow it.
export const followStage = (
	engine: Engine,
	task: Task,
	core: CoreTask<BoardData>,
) => {
	const stage = storeStageOf(core.stageName);

	if (!stage || task.stage === stage) {
		return;
	}

	engine.store.setStage(task.id, stage);
	engine.store.addComment({
		taskId: task.id,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body: `Gaffer: stage ${stage}`,
	});
};
