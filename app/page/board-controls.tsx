import type { ReactNode } from "react";
import { DigestButton } from "../digest/index.js";
import {
	NeedsYouCount,
	QuestionsCount,
	ReviewCount,
} from "../filter-bar/index.js";
import { NewTask } from "./new-task.js";
import type { BoardControlsProps } from "./types-header.js";

// The right half of the toolbar on Main: «Needs you: N» and «Review: N» (they filter), «Questions: N» only while there are any
// (or the filter is on), «New task» and «Сводка».
export const BoardControls = (props: BoardControlsProps): ReactNode => {
	const questions = props.questions ?? 0;

	return (
		<>
			<NeedsYouCount
				count={props.needsYou}
				filters={props.filters}
				setFilters={props.setFilters}
			/>
			<ReviewCount
				count={props.review ?? 0}
				filters={props.filters}
				setFilters={props.setFilters}
			/>
			{(questions > 0 || props.filters.questions) && (
				<QuestionsCount
					count={questions}
					filters={props.filters}
					setFilters={props.setFilters}
				/>
			)}
			{props.tracker !== null && (
				<NewTask open={props.newTaskOpen} onToggle={props.onNewTask} />
			)}
			<DigestButton />
		</>
	);
};
