import { useCallback, useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import {
	RULES_BUTTON,
	Screen,
	TRIAGE_BUTTON,
	triageLine,
} from "../../src/ui/index.js";
import { SoundToggle } from "../filter-bar/index.js";
import { Button, MenuItem, MoreMenu } from "../shared/index.js";
import { Tool, ToolPanels } from "./tool-panels.js";
import type { ScreenState } from "./types.js";
import { useTriageRun } from "./use-triage.js";
import { useTriageToast } from "./use-triage-toast.js";

const RUNNING = (
	<span
		aria-hidden
		className="ml-0.5 size-1.5 animate-pulse rounded-full bg-sky-400"
	/>
);

// «Найти незаконченное» on the toolbar with its last run's line beside it (phase E), and the toolbar's «⋯»: the last
// run's summary, Правила, Projects, Setup and Settings of a project, and the notice sound. Each tool opens its own
// floating panel.
export const ToolsMenu = (props: {
	tracker: Tracker | null;
	screen: ScreenState;
}) => {
	const { screen, tracker } = props;
	const triage = useTriageRun();
	const [tool, setTool] = useState<Tool | null>(null);
	const close = () => setTool(null);
	const openSummary = useCallback(() => setTool(Tool.Summary), []);
	const line = triageLine(triage.run);
	const noProject = tracker === null || isAllTracker(tracker.id);
	const screenItem = (next: Screen, label: string) => (
		<MenuItem
			label={label}
			disabled={noProject}
			title={noProject ? "Pick a project" : undefined}
			pressed={screen.screen === next}
			onClick={() =>
				screen.screen === next ? screen.close() : screen.open(next)
			}
		/>
	);

	useTriageToast(triage, openSummary);

	return (
		<>
			<Button
				aria-pressed={tool === Tool.Triage}
				title={line ?? undefined}
				onClick={() => setTool(tool === Tool.Triage ? null : Tool.Triage)}
			>
				{TRIAGE_BUTTON}
				{triage.running && RUNNING}
			</Button>
			{/* The progress line shows while a run goes; the last run's line is the button's tooltip after it. */}
			{triage.running && line && (
				<span className="hidden max-w-[14rem] truncate text-[11px] text-muted-foreground xl:inline">
					{line}
				</span>
			)}
			<MoreMenu
				label="Ещё"
				title="Итог поиска, правила, проекты, настройки, звук"
				tone="default"
			>
				{(done) => (
					<div className="flex flex-col gap-0.5">
						{triage.run && line && (
							<MenuItem
								label="Итог последнего поиска"
								onClick={() => {
									done();
									setTool(Tool.Summary);
								}}
							/>
						)}
						<MenuItem
							label={RULES_BUTTON}
							onClick={() => {
								done();
								setTool(Tool.Rules);
							}}
						/>
						<MenuItem
							label="Projects"
							onClick={() => {
								done();
								setTool(Tool.Projects);
							}}
						/>
						{tracker !== null && (
							<>
								<hr className="my-1 border-border" />
								{screenItem(Screen.Setup, "Setup")}
								{screenItem(Screen.Settings, "Settings")}
							</>
						)}
						<hr className="my-1 border-border" />
						<SoundToggle />
					</div>
				)}
			</MoreMenu>
			<ToolPanels tool={tool} triage={triage} close={close} />
		</>
	);
};
