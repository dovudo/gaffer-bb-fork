import type { DragEvent } from "react";
import type { DropRow } from "../../src/ui/index.js";
import type { Drag } from "./types.js";

// The card's dragstart: a card that may not be dragged cancels it.
export const dragStartHandler =
	(props: {
		draggable: boolean;
		taskKey: string;
		stage: string;
		row: DropRow;
		// A mirrored Hermes task: every lane refuses it (ADR 0071).
		hermesCard: boolean;
		onDragStart: (drag: Drag) => void;
	}) =>
	(event: DragEvent) => {
		if (!props.draggable) {
			event.preventDefault();

			return;
		}

		event.dataTransfer.effectAllowed = "move";
		event.dataTransfer.setData("text/plain", props.taskKey);
		props.onDragStart({
			key: props.taskKey,
			from: props.stage,
			actions: props.row.actions,
			hiddenEffects: props.row.hiddenEffects,
			missingStages: props.row.missingStages,
			hermesCard: props.hermesCard,
		});
	};
