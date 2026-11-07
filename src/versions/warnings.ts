import type { FlowSpec } from "../spec/index.js";
import { Stage } from "../store/index.js";

const STORE_STAGES: string[] = Object.values(Stage);

// Stage ids outside the store Stage enum: the board renders them from the spec (ADR 0022), but the CLI
// task list, set status and task creation know only built-in stages.
export const applyWarnings = (spec: FlowSpec): string[] =>
	Object.keys(spec.stages)
		.filter((stageId) => !STORE_STAGES.includes(stageId))
		.map(
			(stageId) =>
				`stages.${stageId}: not a built-in stage; the CLI task list and set status know only built-in stages, and new tasks start in backlog or todo`,
		);
