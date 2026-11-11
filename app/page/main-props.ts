import type { ActivityEvent, BoardRow } from "../../src/board/ui.js";
import type { View } from "../../src/ui/index.js";
import type {
	BoardStore,
	LayoutQuery,
	SelectionProps,
} from "../shared/index.js";
import type { ScreenState } from "./types.js";

export interface MainViewProps {
	trackerId: string | null;
	// Setup and Settings replace MainContent (ADR 0026).
	screen: ScreenState;
	view: View;
	message: string | null;
	rows: BoardRow[] | null;
	// useLayout's result; MainContent shows Loading… while pageLayout would be null (ADR 0022).
	layout: LayoutQuery;
	visible: readonly BoardRow[];
	events: ActivityEvent[] | null;
	selectedEvent: string | null;
	onSelectEvent: (id: string) => void;
	locked: ReadonlySet<string>;
	highlighted: ReadonlySet<string>;
	store: BoardStore;
	onEpic: (key: string) => void;
	// The bottleneck line's "Show them": the attention filter is on, and turns on (ADR 0061).
	attentionOn: boolean;
	showAttention: () => void;
	selection: SelectionProps;
}
