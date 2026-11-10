import { useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import { type OpenedScreens, Screen, screenOf } from "../../src/ui/index.js";
import { useSetupState } from "../setup/index.js";
import type { ScreenState } from "./types.js";

// The page remounts BoardPage per tracker, so the map lives at module level for the page session.
let session: OpenedScreens = new Map();

// Marks `screen` as the one project `trackerId` opens with, before its page mounts (the Projects panel's Settings).
export const rememberScreen = (trackerId: string, screen: Screen) => {
	session = new Map(session).set(trackerId, screen);
};

// screenOf over useSetupState (from ../setup/index.js) and an OpenedScreens map kept for the page session:
// open(next) and close() set the entry of tracker.id only. open(next) also closes an open side panel, task
// and thread, with panel.openTask(null); needsFlow is false while loading or with a null tracker.
export const useScreen = (
	tracker: Tracker | null,
	panel: { open: boolean; openTask: (key: string | null) => void },
): ScreenState => {
	// "All projects" has no setup or settings of its own: nothing is fetched and no screen opens.
	const trackerId = isAllTracker(tracker?.id) ? null : (tracker?.id ?? null);
	const setup = useSetupState(trackerId);
	const [opened, setOpened] = useState(session);
	const needsFlow = setup.value?.needsFlow ?? false;

	const remember = (next: Screen) => {
		if (trackerId === null) {
			return;
		}

		session = new Map(session).set(trackerId, next);
		setOpened(session);
	};

	const open = (next: Screen) => {
		remember(next);

		if (panel.open) {
			panel.openTask(null);
		}
	};

	return {
		screen: screenOf({ trackerId, needsFlow, opened }),
		open,
		close: () => remember(Screen.Main),
		setup,
	};
};
