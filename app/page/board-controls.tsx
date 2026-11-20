import type { ReactNode } from "react";
import { DigestButton } from "../digest/index.js";
import { FilterBar } from "../filter-bar/index.js";
import { RulesButton } from "../rules/index.js";
import { NewTask } from "./new-task.js";
import { TriageButton } from "./triage-panel.js";
import type { BoardControlsProps } from "./types-header.js";
import { ViewToggle } from "./view-toggle.js";

// ViewToggle, FilterBar, NewTask, triage, «Сводка» and «Правила».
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
		<TriageButton />
		<DigestButton />
		<RulesButton />
	</>
);
