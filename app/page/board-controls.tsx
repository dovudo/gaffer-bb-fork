import type { ReactNode } from "react";
import { FilterBar } from "../filter-bar/index.js";
import { ImportButton } from "./import-panel.js";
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
			questions={props.questions ?? 0}
		/>
		{props.tracker !== null && (
			<NewTask open={props.newTaskOpen} onToggle={props.onNewTask} />
		)}
		<ImportButton trackers={props.trackers ?? []} />
	</>
);
