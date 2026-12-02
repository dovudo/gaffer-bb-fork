import { ensureCoreTask } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import { hasStage } from "../spec/index.js";
import { CommentKind, Stage } from "../store/index.js";
import { pinnedSpecs } from "../versions/index.js";
import { detailOf } from "./detail.js";
import type { CreateInput } from "./input-types.js";
import { setLabels } from "./labels.js";
import { checkedPreset } from "./task-model.js";
import type { BoardPorts } from "./types.js";

// Why a new task stays in backlog instead of todo: its own pin's spec has no todo, or cannot be read.
// The engine's resolver when it runs, else one over the store (the same rows, parsed again).
const noTodoReason = (ports: BoardPorts, taskId: string) => {
	const pinned = ports.engine()?.versions.pinned ?? pinnedSpecs(ports.store);
	const read = pinned.ofVersion(ports.store.taskFlowVersion(taskId));

	if (!read.ok) {
		return read.reason;
	}

	return hasStage(read.spec, StageName.Todo)
		? undefined
		: `todo is not in flow version ${read.version ?? "built-in"}`;
};

// A new task in backlog or todo; the core task is made at once when the engine is up, else by the projection.
export const createTask = async (ports: BoardPorts, input: CreateInput) => {
	const { store } = ports;

	store.assertNotArchived(input.tracker);

	const preset = checkedPreset(store, input.preset);
	const created = store.createTask({
		projectId: input.tracker,
		title: input.title,
		description: input.description,
		priority: input.priority,
		...(preset === undefined ? {} : { presetOverride: preset }),
	});
	const reason =
		input.status === "todo" ? noTodoReason(ports, created.id) : undefined;
	const task =
		input.status === "todo" && reason === undefined
			? store.setStage(created.id, Stage.Todo)
			: created;

	if (reason !== undefined) {
		store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: ${reason}; the task stays in backlog`,
		});
	}

	setLabels(store, task.id, input.labels ?? []);

	const engine = ports.engine();

	if (engine) {
		await ensureCoreTask(engine, task.id).catch((error: unknown) =>
			ports.warn(`create ${task.key}: ${String(error)}`),
		);
	}

	ports.changed();

	return detailOf(ports, task);
};
