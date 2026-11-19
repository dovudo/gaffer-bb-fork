import type { BoardLayout, TaskDetail } from "../../../src/board/ui.js";
import type { Approval, MoveTask } from "../../shared/index.js";
import type { Act } from "../task-actions/index.js";

/** How much room the panel takes: its dragged width, about two thirds, or the whole page. */
export type PanelSize = "normal" | "wide" | "full";

export interface PanelProps {
	taskKey: string;
	act: Act;
	/** Tells the board a person is changing `key`, so its status change is not highlighted as gaffer's. */
	markHuman: (key: string) => void;
	/** The board's optimistic Approve state for this task, if any. */
	approval: Approval | undefined;
	approve: (key: string) => Promise<TaskDetail>;
	/** The shown board layout, or null while it loads: the status menu offers its columns. */
	layout: BoardLayout | null;
	/** Moves the task to a stage as a drag would; the refusal, or null. */
	move: MoveTask;
	size: PanelSize;
	onSize: (size: PanelSize) => void;
	onClose: () => void;
}
