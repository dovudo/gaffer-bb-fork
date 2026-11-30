import type { ReactNode } from "react";
import { WaitingChip } from "../filter-bar/index.js";
import { NewTask } from "./new-task.js";
import type { BoardControlsProps } from "./types-header.js";

// The right half of the toolbar on Main: «Ждут меня: N» (its popover holds the Needs you, Review and Questions
// filters) and «New task» (ADR 0090).
export const BoardControls = (props: BoardControlsProps): ReactNode => (
	<>
		<WaitingChip
			total={props.focus}
			needsYou={props.needsYou}
			review={props.review}
			questions={props.questions}
			filters={props.filters}
			setFilters={props.setFilters}
		/>
		{props.tracker !== null && (
			<NewTask open={props.newTaskOpen} onToggle={props.onNewTask} />
		)}
	</>
);
