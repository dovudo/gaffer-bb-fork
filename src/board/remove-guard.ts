import { LIVE } from "../effects/index.js";
import { Stage, type Task } from "../store/index.js";
import type { CoreTask } from "./engine-tasks.js";
import { keepsBuiltInRules } from "./remove-rules.js";
import type { BoardPorts } from "./types.js";
import { WORKING } from "./working.js";

const STORE_STAGES: string[] = Object.values(Stage);

// Why removeTask must not delete, checked before any cancel or delete and regardless of force; undefined allows it.
// In order: no engine or no core task in a project with versions; an unreadable or malformed pin; a core stage
// outside the store Stage enum; for a non-null pin in a stage outside WORKING, a running effect (effectState
// set) or a LIVE task_threads row (LIVE from src/effects: Starting or Working; an idle thread does not block); a pinned stage whose onEnter or cancel differs from KANBAN_SPEC's (ADR 0017).
// With an engine, removeTask holds engine.versions.serialize(task.projectId) across engineTaskOf, this check,
// cancelUnlocked and deleteTask, so no migration or apply repins the task between check and delete (ADR 0019).
// Without an engine no key is held: no apply or migration runs without one.
export const deletionRefusal = (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
	key: string,
): string | undefined => {
	const engine = ports.engine();

	if (!engine || !core) {
		return ports.store.latestFlowVersion(task.projectId)
			? "Gaffer engine is starting; try again in a moment"
			: undefined;
	}

	const pinned = engine.versions.pinned.ofTask(core);
	const stage = core.stageName;

	if (!pinned.ok) {
		return `Gaffer: ${pinned.reason}`;
	}

	if (!STORE_STAGES.includes(stage)) {
		return `Gaffer: ${key} is in stage ${stage}, which deletion does not handle yet; cancel it first`;
	}

	const busy =
		core.effectName !== null ||
		core.effectState !== null ||
		ports.store
			.listTaskThreads(task.id)
			.some((thread) => LIVE.includes(thread.liveStatus));
	const outside = !WORKING.some((working) => working === stage);

	return pinned.pin !== null &&
		((outside && busy) || !keepsBuiltInRules(pinned.spec, stage))
		? `Gaffer: ${key} is in stage ${stage}, whose rules flow version ${pinned.version} changes; deletion does not handle that yet; cancel it first`
		: undefined;
};
