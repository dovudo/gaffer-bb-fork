import type { EngineState } from "../engine/index.js";
import type { EngineAction } from "../flow/index.js";
import type { Comment, Task, TaskThread } from "../store/index.js";
import { detail, table } from "./format.js";

export type Shown = {
	task: Task;
	labels: string[];
	engine: EngineState | null;
	comments: Comment[];
	threads: TaskThread[];
	// Keys of the dependencies that are not done yet.
	waiting?: string[];
};

// `pinned`: the stored stage's actions under the task's pin. Stage and actions come from the engine
// when it has a stage (it may be a custom one the stored Stage enum lacks), else from the store.
export const showText = (
	{ task, labels, engine, comments, threads, waiting = [] }: Shown,
	pinned: readonly EngineAction[],
) => {
	const stage = engine?.stage ? engine.stage : task.stage;
	const actions = engine?.stage ? engine.actions : pinned;
	const head = detail([
		["Task", `${task.key} — ${task.title}`],
		["Stage", stage],
		["Priority", task.priority],
		["Labels", labels.join(", ") || "-"],
		["Branch", engine?.branch ?? "-"],
		["Worktree", engine?.worktreePath ?? "-"],
		["Attempts", engine?.attempts ?? 0],
		["Reason", engine?.reason ?? "-"],
		...(waiting.length > 0
			? [["Waits for", waiting.join(", ")] as [string, string]]
			: []),
		["Actions", actions.map((action) => action.effect).join(", ") || "-"],
		["Created", task.createdAt],
	]);
	const threadRows = threads.map((item) => [
		item.threadId,
		item.liveStatus,
		item.presetName,
		item.title,
	]);
	const notes = comments.map(
		(item) =>
			`### ${item.authorName} · ${item.kind} · ${item.createdAt}\n\n${item.body}`,
	);

	return [
		head,
		`Description:\n${task.description || "(none)"}`,
		`Threads:\n${table(["THREAD", "STATUS", "PRESET", "TITLE"], threadRows, "None.")}`,
		`Comments:\n${notes.join("\n\n") || "None."}`,
	].join("\n\n");
};
