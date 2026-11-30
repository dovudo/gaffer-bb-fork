import type {
	ActivityEvent,
	BoardLayout,
	BoardRow,
} from "../../src/board/ui.js";
import type { BoardStore } from "../shared/index.js";

export type { CardModel } from "../../src/ui/index.js";

// What the Focus view writes through: the board's act, so its refetch follows (as «Принять все» does).
export type Board = Pick<BoardStore, "act" | "markHuman" | "approve">;

export type FocusProps = {
	rows: readonly BoardRow[];
	// The shown layout (pageLayout), for the lane of each stage.
	layout: BoardLayout;
	// The activity feed, newest first; null while it loads.
	events: readonly ActivityEvent[] | null;
	board: Board;
	// Opens the task panel.
	onOpen: (key: string) => void;
	onBoard: () => void;
};

// Runs a step of the card: null when it went through, else the refusal in words.
export type Step = Promise<string | null>;
