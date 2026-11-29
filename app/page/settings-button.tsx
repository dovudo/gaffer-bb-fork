import { Screen, SettingsMode, settingsMode } from "../../src/ui/index.js";
import { Button, GearIcon } from "../shared/index.js";
import { SettingsPick } from "./settings-pick.js";
import type { ScreenState } from "./types.js";

// The gear, always on the toolbar (ADR 0090): on a project's board it opens and closes that project's Settings;
// on «Все проекты» it asks which project first; with no project yet it is off.
export const SettingsButton = (props: {
	trackerId: string | null;
	screen: ScreenState;
}) => {
	const { screen } = props;
	const mode = settingsMode(props.trackerId);
	const shown = screen.screen === Screen.Settings;

	if (mode === SettingsMode.Pick) {
		return <SettingsPick />;
	}

	return (
		<Button
			aria-label="Settings"
			aria-pressed={shown}
			disabled={mode === SettingsMode.None}
			title={mode === SettingsMode.None ? "Pick a project" : "Settings"}
			onClick={() => (shown ? screen.close() : screen.open(Screen.Settings))}
			className={`shrink-0 ${shown ? "bg-accent" : ""}`}
		>
			<GearIcon />
		</Button>
	);
};
