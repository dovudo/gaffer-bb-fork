import { useMemo, useState } from "react";
import type { ActivityEvent, BoardRow, Tracker } from "../../src/board/ui.js";
import { mainHidden, pageLayout, type View } from "../../src/ui/index.js";
import { IntakeWindow } from "../intake/index.js";
import { ManagerPanel, type ManagerPanelState } from "../manager/index.js";
import type { Approval, BoardStore, SelectionProps } from "../shared/index.js";
import { DetailSide } from "./detail-side.js";
import type { MainViewProps } from "./main-props.js";
import { MainView } from "./main-view.js";
import { SidePanel } from "./side-panel.js";
import type { PanelState, ScreenState } from "./types.js";

// The main view beside the side panel; a full-size panel hides the main view on Main only (ADR 0026).
export const PageBody = (props: {
	trackerId: string | null;
	screen: ScreenState;
	view: View;
	message: string | null;
	rows: BoardRow[] | null;
	layout: MainViewProps["layout"];
	visible: readonly BoardRow[];
	events: ActivityEvent[] | null;
	locked: ReadonlySet<string>;
	highlighted: ReadonlySet<string>;
	store: BoardStore;
	approval: Approval | undefined;
	onEpic: (key: string) => void;
	selection: SelectionProps;
	panel: PanelState;
	tracker: Tracker | null;
	trackers: readonly Tracker[] | null;
	// The New task window replaces the work area (kept mounted underneath, hidden).
	newTaskOpen: boolean;
	closeNewTask: () => void;
	manager: ManagerPanelState;
	showView: (view: View) => void;
}) => {
	const { panel } = props;
	// Feed rows are not tasks: a task has many events, so the feed keeps its own row selection.
	const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
	// The same layout the board shows (LayoutProvider), for the panel's status menu.
	const { layout, error } = props.layout;
	const shownLayout = useMemo(
		() => pageLayout(layout, error, props.rows ?? []),
		[layout, error, props.rows],
	);

	return (
		<div className="flex min-h-0 flex-1">
			{props.newTaskOpen && props.tracker && (
				<IntakeWindow
					tracker={props.tracker}
					trackers={props.trackers ?? []}
					store={props.store}
					openTask={panel.openTask}
					onClose={props.closeNewTask}
				/>
			)}
			<div
				className={props.newTaskOpen ? "hidden" : "flex min-h-0 min-w-0 flex-1"}
			>
				<main
					className={`min-h-0 min-w-0 flex-1 flex-col ${mainHidden(props.screen.screen, panel.open && !props.manager.open && panel.size === "full") ? "hidden" : "flex"}`}
				>
					<MainView
						{...props}
						selectedEvent={selectedEvent}
						onSelectEvent={setSelectedEvent}
					/>
				</main>
				{props.manager.open && (
					<SidePanel
						size={panel.size === "full" ? "normal" : panel.size}
						width={panel.width}
						onWidth={panel.setWidth}
					>
						<ManagerPanel onClose={props.manager.close} />
					</SidePanel>
				)}
				{panel.open && !props.manager.open && (
					<DetailSide
						taskKey={panel.taskKey}
						thread={panel.thread}
						store={props.store}
						approval={props.approval}
						layout={shownLayout}
						size={panel.size}
						width={panel.width}
						onSize={panel.setSize}
						onWidth={panel.setWidth}
						closeThread={panel.closeThread}
						openTask={panel.openTask}
					/>
				)}
			</div>
		</div>
	);
};
