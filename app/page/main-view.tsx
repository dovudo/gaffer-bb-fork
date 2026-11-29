import { Screen, type View } from "../../src/ui/index.js";
import { Notices } from "../health/index.js";
import { SettingsView } from "../settings/index.js";
import { SetupView } from "../setup/index.js";
import { ErrorBoundary, LayoutProvider } from "../shared/index.js";
import { MainContent } from "./main-content.js";
import type { MainViewProps } from "./main-props.js";

// How the error boundary names each view.
const VIEW_LABELS: Record<View, string> = {
	focus: "focus view",
	list: "list",
	board: "board",
	activity: "activity feed",
};

// Setup and Settings replace the view (ADR 0026); the view sits in LayoutProvider: pageLayout over
// `layout` and the rows (ADR 0022).
export const MainView = (props: MainViewProps) => {
	const { screen, trackerId } = props;

	if (trackerId !== null && screen.screen === Screen.Setup) {
		return (
			<ErrorBoundary label="setup" resetKey={trackerId}>
				<SetupView
					trackerId={trackerId}
					setup={screen.setup}
					close={screen.close}
					openSettings={() => screen.open(Screen.Settings)}
				/>
			</ErrorBoundary>
		);
	}

	if (trackerId !== null && screen.screen === Screen.Settings) {
		return (
			<ErrorBoundary label="settings" resetKey={trackerId}>
				<SettingsView trackerId={trackerId} close={screen.close} />
			</ErrorBoundary>
		);
	}

	return (
		<ErrorBoundary label={VIEW_LABELS[props.view]} resetKey={props.view}>
			<LayoutProvider query={props.layout} rows={props.rows}>
				<Notices />
				<MainContent {...props} />
			</LayoutProvider>
		</ErrorBoundary>
	);
};
