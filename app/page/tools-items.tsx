import {
	DIGEST_BUTTON,
	RULES_BUTTON,
	Screen,
	TRIAGE_BUTTON,
} from "../../src/ui/index.js";
import { SoundToggle } from "../filter-bar/index.js";
import { MenuItem } from "../shared/index.js";
import { Tool } from "./tool-panels.js";
import type { ScreenState } from "./types.js";

// The entries of the toolbar's «⋯» (ADR 0090): «Найти незаконченное» with its progress line while it runs, the
// last run's summary, «Сводка», Правила, Projects, Setup of a project and the notice sound. Settings is the gear.
export const ToolsItems = (props: {
	pick: (tool: Tool) => void;
	tool: Tool | null;
	running: boolean;
	line: string | null;
	hasRun: boolean;
	// null: no project yet; true: «Все проекты», which has no Setup of its own.
	noSetup: boolean | null;
	screen: ScreenState;
}) => {
	const { pick, screen, noSetup } = props;
	const item = (tool: Tool, label: string, sub?: string | null) => (
		<MenuItem
			label={label}
			sub={sub}
			pressed={props.tool === tool}
			onClick={() => pick(tool)}
		/>
	);

	return (
		<div className="flex flex-col gap-0.5">
			{item(Tool.Triage, TRIAGE_BUTTON, props.running ? props.line : null)}
			{props.hasRun &&
				props.line &&
				item(Tool.Summary, "Итог последнего поиска", props.line)}
			{item(Tool.Digest, DIGEST_BUTTON)}
			<hr className="my-1 border-border" />
			{item(Tool.Rules, RULES_BUTTON)}
			{item(Tool.Projects, "Projects")}
			{noSetup !== null && (
				<MenuItem
					label="Setup"
					disabled={noSetup}
					title={noSetup ? "Pick a project" : undefined}
					pressed={screen.screen === Screen.Setup}
					onClick={() =>
						screen.screen === Screen.Setup
							? screen.close()
							: screen.open(Screen.Setup)
					}
				/>
			)}
			<hr className="my-1 border-border" />
			<SoundToggle />
		</div>
	);
};
