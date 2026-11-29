import { boardControlsShown } from "../../src/ui/index.js";
import { FilterBar, ProjectPicker } from "../filter-bar/index.js";
import { BoardControls } from "./board-controls.js";
import { ErrorDot } from "./error-dot.js";
import { SettingsButton } from "./settings-button.js";
import { ToolsMenu } from "./tools-menu.js";
import type { HeaderProps } from "./types-header.js";
import { ViewToggle } from "./view-toggle.js";

// One calm toolbar row (two on a narrow screen, ADR 0090): on the left the view icons, the project picker, the
// search icon and «Фильтры»; on the right «Ждут меня», «New task», the Settings gear, «⋯», the manager's button
// and the error dot. Setup and Settings keep only the picker and the right end (ADR 0026).
export const Header = (props: HeaderProps) => {
	const shown = boardControlsShown(props.screen.screen);

	return (
		<header className="flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-1.5">
			{shown && (
				<ViewToggle
					view={props.view}
					disabled={props.tracker === null}
					onPick={props.onView}
				/>
			)}
			<ProjectPicker
				tracker={props.tracker}
				trackers={props.trackers}
				filters={props.filters}
				setFilters={props.setFilters}
				onProject={props.onProject}
			/>
			{shown && (
				<FilterBar
					filters={props.filters}
					setFilters={props.setFilters}
					labels={props.labels}
					search={props.search}
				/>
			)}
			<div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
				{shown && <BoardControls {...props} />}
				<SettingsButton
					trackerId={props.tracker?.id ?? null}
					screen={props.screen}
				/>
				<ToolsMenu tracker={props.tracker} screen={props.screen} />
				{props.extra}
				<ErrorDot error={props.error} retry={props.retry} />
			</div>
		</header>
	);
};
