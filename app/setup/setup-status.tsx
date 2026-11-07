import type { SetupState } from "../../src/board/ui.js";
import { Button } from "../shared/index.js";

const flowText = (state: SetupState) => {
	if (state.version === null) {
		return state.implicitFlow
			? "No flow chosen: this project's tasks run on the built-in kanban flow."
			: "No flow chosen.";
	}

	return `Flow: ${state.flowName ?? "unreadable"} (version ${state.version}).`;
};

// The flow status and the settings status, with Open settings, and Skip for now or Close.
export const SetupStatus = (props: {
	state: SetupState;
	openSettings: () => void;
	close: () => void;
}) => (
	<header className="flex flex-col gap-1">
		<div className="flex items-center gap-2">
			<h2 className="text-base font-semibold">Set up this project</h2>
			<Button tone="ghost" className="ml-auto" onClick={props.close}>
				{props.state.version === null ? "Skip for now" : "Close"}
			</Button>
		</div>
		<p>{flowText(props.state)}</p>
		<p className="flex items-center gap-2 text-xs text-muted-foreground">
			{props.state.configured ? "Settings saved." : "Settings not saved yet."}
			<Button tone="ghost" onClick={props.openSettings}>
				Open settings
			</Button>
		</p>
	</header>
);
