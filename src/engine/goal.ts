import { newRecord, writeRecord } from "../plan/index.js";
import type { Store, Task } from "../store/index.js";
import { stageOf } from "../versions/index.js";
import { callEffect } from "./call.js";
import { ensureCoreTask } from "./create.js";
import type { Engine } from "./types.js";

// The backlog action that sends a goal to the planner (a `goto` to the planning stage).
export const DECOMPOSE = "decompose";

const TITLE_CHARS = 80;

export type GoalInput = {
	projectId: string;
	goal: string;
	notes?: string | undefined;
	title?: string | undefined;
};

const titleOf = (input: GoalInput) => {
	const given = input.title?.trim();

	if (given) {
		return given;
	}

	const first = input.goal.trim().split("\n")[0] ?? "";

	return first.length > TITLE_CHARS
		? `${first.slice(0, TITLE_CHARS - 1)}…`
		: first;
};

// The project's newest flow version must offer the planning action; checked before anything is created, so
// a project on an older flow gets a clear refusal instead of a goal nobody can plan.
const planningRefusal = (engine: Engine, store: Store, projectId: string) => {
	const latest = store.latestFlowVersion(projectId);
	const read = engine.versions.pinned.ofVersion(latest ? latest.id : null);

	if (!read.ok) {
		return `Gaffer: ${read.reason}`;
	}

	return stageOf(read.spec, "backlog")?.actions.includes(DECOMPOSE)
		? undefined
		: `Gaffer: the flow of this project has no planning (action ${DECOMPOSE} in backlog); apply flows-proposed/planner.flow.json first`;
};

// A goal: an epic that holds the goal text and its plan record, sent to the planner at once. Nothing is
// built and no dependent task exists until a person approves the plan.
export const createGoal = async (
	engine: Engine,
	store: Store,
	input: GoalInput,
): Promise<Task> => {
	if (input.goal.trim() === "") {
		throw new Error("Gaffer: the goal is empty");
	}

	store.assertNotArchived(input.projectId);

	const refusal = planningRefusal(engine, store, input.projectId);

	if (refusal) {
		throw new Error(refusal);
	}

	const task = store.createTask({
		projectId: input.projectId,
		title: titleOf(input),
		description: input.goal.trim(),
	});

	writeRecord(store, task.id, newRecord(input.goal.trim(), input.notes ?? ""));
	await ensureCoreTask(engine, task.id);

	const result = await callEffect(engine, task.id, DECOMPOSE);

	if (!result.ok) {
		throw new Error(
			`${result.reason} (the goal ${task.key} was created; run action ${DECOMPOSE} to retry)`,
		);
	}

	return task;
};
