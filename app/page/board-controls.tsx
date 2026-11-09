import type { ReactNode } from "react";
import { FilterBar } from "../filter-bar/index.js";
import { ImportButton } from "./import-panel.js";
import { NewGoal } from "./new-goal.js";
import { NewTask } from "./new-task.js";
import type { BoardControlsProps } from "./types-header.js";
import { ViewToggle } from "./view-toggle.js";

// ViewToggle, FilterBar and NewTask.
export const BoardControls = (props: BoardControlsProps): ReactNode => (
	<>
		<ViewToggle
			view={props.view}
			disabled={props.tracker === null}
			onPick={props.onView}
		/>
		<FilterBar
			filters={props.filters}
			setFilters={props.setFilters}
			labels={props.labels}
			search={props.search}
			needsYou={props.needsYou}
		/>
		{props.tracker !== null && (
			<NewTask
				tracker={props.tracker}
				trackers={props.trackers ?? []}
				onCreate={props.onCreate}
			/>
		)}
		{props.tracker !== null && (
			<NewGoal
				tracker={props.tracker}
				trackers={props.trackers ?? []}
				onGoal={props.onGoal}
			/>
		)}
		<ImportButton trackers={props.trackers ?? []} />
	</>
);
