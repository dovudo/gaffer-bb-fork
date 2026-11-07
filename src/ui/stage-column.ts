import { type Column, columnOfStageId } from "../board/ui.js";

// The kanban column whose visuals (stop menu, hints, status sections) a row or detail keeps;
// undefined for a custom stage.
export const kanbanColumnOf = (item: { stage: string }): Column | undefined =>
	columnOfStageId(item.stage);
