import type { Task } from "gaffer";
import { type BoardData, FLOW_NAME, StageName } from "../flow/index.js";
import { CommentKind } from "../store/index.js";
import { callUnlocked } from "./call.js";
import type { Engine } from "./types.js";

// A merge that stopped on a conflict is a reversible step: Gaffer sends the task back to the builder with the
// conflict as context (the `rebuild` action, which the owner's "Resolve conflicts" runs), at most this many
// times per task; the next conflict waits for a person (ADR 0066).
export const MAX_CONFLICT_RESOLVES = 2;
export const REBUILD = "rebuild";

const CONFLICT = /^merge conflict in:\s*/i;

const actionsOf = (engine: Engine, core: Task<BoardData>) => {
	const pinned = engine.versions.pinned.ofTask(core);

	return pinned.ok ? (pinned.spec.stages[core.stageName]?.actions ?? []) : [];
};

// A parked conflict this pass may resolve: its files, or null.
export const conflictOf = (
	engine: Engine,
	core: Task<BoardData>,
): string | null => {
	const reason = core.data.reason ?? "";

	if (
		core.flowName !== FLOW_NAME ||
		core.stageName !== StageName.NeedsHuman ||
		core.effectName ||
		!CONFLICT.test(reason) ||
		(core.data.conflictResolves ?? 0) >= MAX_CONFLICT_RESOLVES ||
		!actionsOf(engine, core).includes(REBUILD)
	) {
		return null;
	}

	return reason.replace(CONFLICT, "").split("\n")[0]?.slice(0, 300) ?? "";
};

// Counts the resolve, then runs the rebuild fenced on the counter it saw; a refused call takes the count back.
const resolveOne = (
	engine: Engine,
	projectId: string,
	taskId: string,
	core: Task<BoardData>,
) =>
	engine.versions.serialize(projectId, async () => {
		const fresh = await engine.core.getTask(core.id);

		if (
			!fresh ||
			fresh.counter !== core.counter ||
			!conflictOf(engine, fresh)
		) {
			return null;
		}

		const count = (fresh.data.conflictResolves ?? 0) + 1;
		const set = (value: number) =>
			engine.core.update(core.id, (latest) => ({
				...latest,
				conflictResolves: value,
			}));

		await set(count);

		const result = await callUnlocked(engine, taskId, REBUILD, fresh.counter);

		if (!result.ok) {
			await set(count - 1);
		}

		return result.ok ? count : null;
	});

// One pass, run by the projection with the core tasks it just read.
export const watchConflicts = async (
	engine: Engine,
	cores: Task<BoardData>[],
) => {
	for (const core of cores) {
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const files = task ? conflictOf(engine, core) : null;

		if (!task || files === null) {
			continue;
		}

		const count = await resolveOne(engine, task.projectId, task.id, core).catch(
			(error) => {
				engine.onError(error);

				return null;
			},
		);

		if (count !== null) {
			engine.store.addComment({
				taskId: task.id,
				kind: CommentKind.System,
				authorName: "Gaffer",
				body: `Gaffer: the merge stopped on a conflict in ${files}; sent the agent to resolve it by itself (${count} of ${MAX_CONFLICT_RESOLVES}).`,
			});
		}
	}
};
