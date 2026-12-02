import type { BoardRow } from "../../src/board/ui.js";
import { FocusView } from "../focus/index.js";
import { useBoardLayout } from "../shared/index.js";
import type { MainViewProps } from "./main-props.js";

// The Focus view over the page's rows, the shown layout and the activity feed (ADR 0093).
export const FocusMain = (props: MainViewProps & { rows: BoardRow[] }) => (
	<FocusView
		rows={props.rows}
		layout={useBoardLayout()}
		events={props.events}
		board={props.store}
		onOpen={props.selection.onOpen}
		onBoard={() => props.showView("board")}
	/>
);
