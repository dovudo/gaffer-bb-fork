import { Screen } from "./screen.js";
import type { OpenedScreens } from "./types-setup.js";

// Main for a null tracker; opened.get(trackerId) when set; else Setup when it needs a flow (ADR 0026).
export const screenOf = (input: {
	trackerId: string | null;
	needsFlow: boolean;
	opened: OpenedScreens;
}): Screen => {
	if (input.trackerId === null) {
		return Screen.Main;
	}

	const opened = input.opened.get(input.trackerId);

	if (opened !== undefined) {
		return opened;
	}

	return input.needsFlow ? Screen.Setup : Screen.Main;
};

export const boardControlsShown = (screen: Screen): boolean =>
	screen === Screen.Main;

// A full-size panel hides <main> only on Main.
export const mainHidden = (screen: Screen, fullPanel: boolean): boolean =>
	boardControlsShown(screen) && fullPanel;
