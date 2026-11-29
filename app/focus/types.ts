import type {
	ActivityEvent,
	BoardLayout,
	BoardRow,
	ReviewDecision,
	TaskDetail,
} from "../../src/board/ui.js";
import type { DecisionBrief } from "../../src/ui/index.js";
import type { Loaded } from "../attention/index.js";
import type { BoardStore } from "../shared/index.js";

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

// What the decision card read of its task: the detail, the decision card's brief (null outside it), the
// recommending row of «Принять все рекомендации» (null without a ready brief or a Hermes choice), the Review packet.
export type CardModel = {
	detail: TaskDetail;
	decision: DecisionBrief | null;
	accept: Loaded | null;
	packet: ReviewDecision | null;
};

// Runs a step of the card: null when it went through, else the refusal in words.
export type Step = Promise<string | null>;
