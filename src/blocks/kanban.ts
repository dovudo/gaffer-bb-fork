import type { EffectName } from "../flow/index.js";
import { kanbanMoves } from "./kanban-moves.js";
import { kanbanWork } from "./kanban-work.js";
import type { TypedRef } from "./types.js";

// Today's board, composed from blocks; behaviour and step names match the old effect maps.
export const KANBAN = {
	...kanbanMoves,
	...kanbanWork,
} satisfies Record<EffectName, TypedRef>;
