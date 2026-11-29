import { useCallback, useState } from "react";
import { Screen } from "../../src/ui/index.js";
import { AcceptAllProvider } from "../attention/index.js";
import { ManagerButton, useManagerPanel } from "../manager/index.js";
import { ReviewVerdictProvider } from "../review/index.js";
import {
	FlowProvider,
	ProjectsProvider,
	useFlowQuery,
	usePanelRoute,
} from "../shared/index.js";
import { loadMessage } from "./load-message.js";
import { PageBody } from "./page-body.js";
import { PageHeader } from "./page-header.js";
import { PageShell } from "./page-shell.js";
import type { BoardPageProps } from "./types.js";
import { useDefaultView } from "./use-default-view.js";
import { usePageData } from "./use-page-data.js";
import { usePageKeys } from "./use-page-keys.js";
import { usePanelPrefs } from "./use-panel-prefs.js";
import { rememberScreen, useScreen } from "./use-screen.js";

// The board of one tracker. Composes usePageData (data, filters), usePanelRoute (side panel
// and selection), useScreen (Setup and Settings) and usePageKeys (page keys).
export const BoardPage = (props: BoardPageProps) => {
	const { route, view, tracker, go } = props;
	const data = usePageData(tracker?.id ?? null, view);
	const { board, layout, rows, locked, activity, filters } = data;
	const flow = useFlowQuery(tracker?.id ?? null);

	useDefaultView(route, tracker, rows, layout.layout, go);
	const panel = usePanelRoute(route, tracker, view, go);
	const screen = useScreen(tracker, panel);
	const prefs = usePanelPrefs();
	const { root, search } = usePageKeys(tracker, view, panel, go);
	const { taskKey } = panel;
	// The manager's panel takes the right side in place of the task's (one right panel at a time).
	const manager = useManagerPanel(root, taskKey, panel.thread);
	const openFromBoard = panel.selection.onOpen;
	const onOpen = useCallback(
		(key: string) => {
			manager.close();
			openFromBoard(key);
		},
		[manager.close, openFromBoard],
	);
	// The New task window covers the work area; closing it keeps a running interview.
	const [newTaskOpen, setNewTaskOpen] = useState(false);
	const newTask = {
		open: newTaskOpen,
		toggle: () => setNewTaskOpen(!newTaskOpen),
	};

	const openSettings = (trackerId: string) => {
		if (trackerId === tracker?.id) {
			screen.open(Screen.Settings);

			return;
		}

		rememberScreen(trackerId, Screen.Settings);
		go(trackerId, view, null);
	};

	return (
		<ProjectsProvider
			tracker={tracker}
			trackers={props.trackers}
			rows={rows}
			reload={props.reloadTrackers}
			openSettings={openSettings}
		>
			<FlowProvider stats={flow}>
				<AcceptAllProvider rows={rows} board={board.store} layout={layout}>
					<ReviewVerdictProvider board={board.store}>
						<PageShell root={root} nav={panel}>
							<PageHeader
								page={props}
								data={data}
								search={search}
								taskKey={taskKey}
								screen={screen}
								newTask={newTask}
								extra={
									<ManagerButton
										open={manager.open}
										onToggle={manager.toggle}
									/>
								}
							/>
							<PageBody
								trackerId={tracker?.id ?? null}
								screen={screen}
								view={view}
								message={loadMessage(props)}
								rows={rows}
								layout={layout}
								visible={filters.visible}
								events={activity.events}
								locked={locked}
								highlighted={board.highlighted}
								store={board.store}
								approval={
									taskKey === null ? undefined : board.approvals[taskKey]
								}
								onEpic={filters.filterEpic}
								selection={{ ...panel.selection, onOpen }}
								manager={manager}
								panel={{ ...prefs, ...panel }}
								tracker={tracker}
								trackers={props.trackers}
								newTaskOpen={newTaskOpen}
								closeNewTask={() => setNewTaskOpen(false)}
								showView={(next) => tracker && go(tracker.id, next, taskKey)}
							/>
						</PageShell>
					</ReviewVerdictProvider>
				</AcceptAllProvider>
			</FlowProvider>
		</ProjectsProvider>
	);
};
