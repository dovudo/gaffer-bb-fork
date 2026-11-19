import { boardControlsShown, plainError } from "../../src/ui/index.js";
import { FilterMenu, useProjects } from "../shared/index.js";
import { BoardControls } from "./board-controls.js";
import { projectOption } from "./project-option.js";
import { ScreenButtons } from "./screen-buttons.js";
import type { HeaderProps } from "./types-header.js";

// Project picker, the board controls (on Main only, ADR 0026), the Setup and Settings buttons and the
// error line.
export const Header = (props: HeaderProps) => {
	const projects = useProjects();

	return (
		<header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
			<FilterMenu
				label="Project"
				value={props.tracker?.id ?? ""}
				options={(props.trackers ?? []).map(projectOption(projects.tags))}
				onPick={(value) => {
					if (value !== "" && value !== props.tracker?.id) {
						props.onProject(value);
					}
				}}
			/>
			{boardControlsShown(props.screen.screen) && <BoardControls {...props} />}
			<div className="ml-auto flex items-center gap-2">
				{props.error && (
					<span role="alert" className="text-xs text-destructive">
						{plainError(props.error)}
					</span>
				)}
				<ScreenButtons tracker={props.tracker} screen={props.screen} />
			</div>
		</header>
	);
};
