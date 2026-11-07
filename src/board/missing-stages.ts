import { hasStage, KANBAN_SPEC } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";

// The kanban stage ids the task's pin lacks; the board offers no drop into them (ADR 0022). An unreadable
// pin lists none: it hides every kanban effect of the stage, so no kanban drop is offered anyway.
export const missingStages = (pinned: Pinned): string[] =>
	pinned.ok
		? Object.keys(KANBAN_SPEC.stages).filter(
				(stageId) => !hasStage(pinned.spec, stageId),
			)
		: [];
