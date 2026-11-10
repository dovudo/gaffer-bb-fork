import type { BoardLayout, SetupState, Tracker } from "../../src/board/ui.js";
import type { Route, Screen, View } from "../../src/ui/index.js";
import type { PanelSize } from "../detail/index.js";
import type {
	Approval,
	BoardStore,
	Go,
	QuerySnapshot,
} from "../shared/index.js";

export interface BoardPageProps {
	route: Route;
	view: View;
	tracker: Tracker | null;
	trackers: readonly Tracker[] | null;
	loadError: string | null;
	go: Go;
	// Fetches the project list again (the Projects panel changed something).
	reloadTrackers?: () => void;
}

export interface PanelState {
	open: boolean;
	taskKey: string | null;
	thread: string | null;
	size: PanelSize;
	width: number;
	setSize: (size: PanelSize) => void;
	setWidth: (width: number) => void;
	closeThread: () => void;
	openTask: (key: string | null) => void;
}

export interface DetailSideProps {
	taskKey: string | null;
	thread: string | null;
	store: BoardStore;
	approval: Approval | undefined;
	/** The shown board layout, or null while it loads. */
	layout: BoardLayout | null;
	size: PanelSize;
	width: number;
	onSize: (size: PanelSize) => void;
	onWidth: (width: number) => void;
	closeThread: () => void;
	openTask: (key: string | null) => void;
}

// useScreen's result: the shown screen, Setup or Settings opened and closed per project (ADR 0026).
export interface ScreenState {
	screen: Screen;
	open: (next: Screen) => void;
	close: () => void;
	setup: QuerySnapshot<SetupState>;
}
