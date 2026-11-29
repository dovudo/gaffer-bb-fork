import { ActivityView } from "../activity/index.js";
import { BoardView } from "../board/index.js";
import { InboxSection } from "../inbox/index.js";
import { ListView } from "../list/index.js";
import { useLayoutReady } from "../shared/index.js";
import { FocusMain } from "./focus-main.js";
import type { MainViewProps } from "./main-props.js";

const Note = (props: { text: string }) => (
	<p className="p-6 text-sm text-muted-foreground">{props.text}</p>
);

// What the main area shows: a note while loading or failed, else the picked view.
// Board and list wait until the layout loads or fails; a layout error shows in the header (ADR 0022).
export const MainContent = (props: MainViewProps) => {
	const layoutReady = useLayoutReady();

	if (props.message !== null) {
		return <Note text={props.message} />;
	}

	if (props.view === "activity") {
		return props.events === null ? (
			<Note text="Loading…" />
		) : (
			<ActivityView
				events={props.events}
				selected={props.selectedEvent}
				onSelect={props.onSelectEvent}
				onOpen={props.selection.onOpen}
			/>
		);
	}

	if (props.rows === null || !layoutReady) {
		return <Note text="Loading…" />;
	}

	if (props.view === "focus") {
		return <FocusMain {...props} rows={props.rows} />;
	}

	// The Inbox stays one thin line above the board until it is opened; the bottleneck lives in its lane's
	// header (LaneAvg), the notices above (Notices).
	const banner = <InboxSection />;

	if (props.view === "board") {
		return (
			<>
				{banner}
				<BoardView
					rows={props.visible}
					all={props.rows}
					locked={props.locked}
					highlighted={props.highlighted}
					onMove={props.store.move}
					onStop={props.store.stop}
					danger={props.store.dangerFor}
					onEpic={props.onEpic}
					{...props.selection}
				/>
			</>
		);
	}

	return (
		<>
			{banner}
			<ListView
				rows={props.visible}
				highlighted={props.highlighted}
				onEpic={props.onEpic}
				{...props.selection}
			/>
		</>
	);
};
