import type { EngineState } from "./types-state.js";

// The state of a task without a core task yet.
export const emptyState = (
	taskId: string,
	coreTaskId: string | null,
): EngineState => ({
	taskId,
	coreTaskId,
	stage: null,
	effectName: null,
	effectState: null,
	lastError: null,
	counter: 0,
	actions: [],
	reason: null,
	branch: null,
	worktreePath: null,
	attempts: 0,
	mergedSha: null,
	review: null,
});
