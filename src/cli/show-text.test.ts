import { expect, it } from "vitest";
import type { EngineState } from "../engine/index.js";
import { Tone } from "../flow/index.js";
import { Priority, Stage, type Task } from "../store/index.js";
import { showText } from "./show-text.js";

const task: Task = {
	id: "task-1",
	projectId: "project-1",
	number: 1,
	key: "ABC-1",
	title: "One",
	description: "",
	priority: Priority.None,
	parentTaskId: null,
	position: 1,
	stage: Stage.Backlog,
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

const engineIn = (stage: string | null): EngineState => ({
	taskId: task.id,
	coreTaskId: null,
	stage,
	effectName: null,
	effectState: null,
	lastError: null,
	counter: 0,
	actions: [{ effect: "redo", label: "Redo", tone: Tone.Secondary }],
	reason: null,
	branch: null,
	worktreePath: null,
	attempts: 0,
	mergedSha: null,
	review: null,
});

const shownWith = (engine: EngineState | null) =>
	showText({ task, labels: [], engine, comments: [], threads: [] }, [
		{ effect: "plan", label: "Plan", tone: Tone.Secondary },
	]);

it("prints the engine's stage with its actions, even a custom stage", () => {
	const text = shownWith(engineIn("security"));

	expect(text).toContain("Stage     security");
	expect(text).toContain("Actions   redo");
});

it("prints the stored stage and pinned actions while the engine has no stage", () => {
	expect(shownWith(engineIn(null))).toContain("Stage     backlog");
	expect(shownWith(null)).toContain("Actions   plan");
});
