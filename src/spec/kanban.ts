import { kanbanColumns } from "./kanban-columns.js";
import { kanbanMoveEffects } from "./kanban-effects-moves.js";
import { kanbanWorkEffects } from "./kanban-effects-work.js";
import { kanbanStages } from "./kanban-stages.js";
import type { FlowSpec } from "./types.js";

// The built-in template: today's board, byte-identical behaviour.
export const KANBAN_SPEC: FlowSpec = {
	name: "kanban",
	stages: kanbanStages,
	effects: { ...kanbanMoveEffects, ...kanbanWorkEffects },
	columns: kanbanColumns,
};
