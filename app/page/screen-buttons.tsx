import type { ReactNode } from "react";
import { isAllTracker } from "../../src/board/ui.js";
import { Screen } from "../../src/ui/index.js";
import { Button } from "../shared/index.js";
import type { ScreenButtonsProps } from "./types-header.js";

const BUTTONS: readonly { screen: Screen; label: string }[] = [
	{ screen: Screen.Setup, label: "Setup" },
	{ screen: Screen.Settings, label: "Settings" },
];

// Setup and Settings, for a non-null tracker; disabled on "all projects", which has no settings.
export const ScreenButtons = (props: ScreenButtonsProps): ReactNode => {
	const { screen } = props;

	if (props.tracker === null) {
		return null;
	}

	const all = isAllTracker(props.tracker.id);

	return BUTTONS.map((button) => (
		<Button
			key={button.screen}
			tone="ghost"
			disabled={all}
			title={all ? "Выберите проект" : undefined}
			aria-pressed={screen.screen === button.screen}
			className={
				screen.screen === button.screen ? "bg-accent text-foreground" : ""
			}
			onClick={() =>
				screen.screen === button.screen
					? screen.close()
					: screen.open(button.screen)
			}
		>
			{button.label}
		</Button>
	));
};
