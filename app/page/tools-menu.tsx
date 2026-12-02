import { useCallback, useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import { triageLine } from "../../src/ui/index.js";
import { MoreMenu } from "../shared/index.js";
import { Tool, ToolPanels } from "./tool-panels.js";
import { ToolsItems } from "./tools-items.js";
import type { ScreenState } from "./types.js";
import { useTriageRun } from "./use-triage.js";
import { useTriageToast } from "./use-triage-toast.js";

const RUNNING = (
	<span
		aria-hidden
		className="ml-0.5 size-1.5 animate-pulse rounded-full bg-sky-400"
	/>
);

// The toolbar's «⋯» of the less frequent tools (ADR 0090). A pulsing dot on it while «Найти незаконченное» runs,
// its progress line as the tooltip, and a toast when the run ends. Each tool opens its own floating panel.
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

	useTriageToast(triage, openSummary);

	return (
		<>
			<MoreMenu
				label="Ещё"
				title={
					triage.running && line
						? line
						: "Найти незаконченное, сводка, правила, проекты, звук"
				}
				tone="default"
				badge={triage.running ? RUNNING : undefined}
			>
				{(done) => (
					<ToolsItems
						pick={(next) => {
							done();
							setTool(tool === next ? null : next);
						}}
						tool={tool}
						running={triage.running}
						line={line}
						hasRun={triage.run !== null}
						noSetup={tracker === null ? null : isAllTracker(tracker.id)}
						screen={screen}
					/>
				)}
			</MoreMenu>
			<ToolPanels tool={tool} triage={triage} close={close} />
		</>
	);
};
