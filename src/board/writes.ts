import { columnOfStage, moveStageOf } from "./columns.js";
import { addUserComment } from "./comment.js";
import { createTask } from "./create.js";
import { detailByKey, detailOf, requireTaskByKey } from "./detail.js";
import { editTask } from "./edit.js";
import { refuseHermes } from "./hermes-rows.js";
import type {
	CommentInput,
	CreateInput,
	DeleteInput,
	EditInput,
	MoveInput,
	SetStatusInput,
	UpdateInput,
} from "./input-types.js";
import { moveTo } from "./moves.js";
import { removeTask } from "./remove.js";
import type { BoardPorts } from "./types.js";

// `to` is a Column value or a stage id; moveStageOf turns it into the stage id (ADR 0023).
const moved = async (ports: BoardPorts, key: string, to: MoveInput["to"]) => {
	const task = requireTaskByKey(ports, key);

	refuseHermes(ports.store, task.id);
	await moveTo(ports, task, moveStageOf(to));

	return { ok: true as const, detail: await detailByKey(ports, key) };
};

export const writeHandlers = (ports: BoardPorts) => ({
	create: (input: CreateInput) => createTask(ports, input),
	update: (input: UpdateInput) => editTask(ports, input.key, input.change),
	edit: (input: EditInput) =>
		editTask(ports, input.key, { description: input.description }),
	comment: async (input: CommentInput) => {
		const task = requireTaskByKey(ports, input.key);
		await addUserComment(ports, task, input.body, true);

		return detailOf(ports, task);
	},
	move: (input: MoveInput) => moved(ports, input.key, input.to),
	setStatus: (input: SetStatusInput) =>
		moved(ports, input.key, columnOfStage(input.status)),
	delete: async (input: DeleteInput) => {
		await removeTask(ports, input.key, input.force === true);

		return { ok: true as const, deleted: input.key };
	},
});
