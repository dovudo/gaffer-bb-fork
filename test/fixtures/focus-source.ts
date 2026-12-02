import { layoutOf } from "../../src/board/layout.js";
import type { BoardRow, TaskDetail } from "../../src/board/ui.js";
import type { FocusSource } from "../../src/focus/index.js";
import type { HermesCardView } from "../../src/hermes/view.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { recordingWrites } from "./focus.js";

export type FocusTask = {
	row: BoardRow;
	detail: TaskDetail;
	hermes?: HermesCardView;
};

// A FocusSource over fixed rows and details on the kanban layout, recording every write (`refuse` names a call
// that is refused). `tasks` may be edited between calls.
export const fakeFocus = (tasks: FocusTask[], refuse: string | null = null) => {
	const { calls, writes } = recordingWrites(refuse);
	const find = (key: string) => {
		const found = tasks.find((task) => task.row.key === key);

		if (!found) {
			throw new Error(`Task not found: ${key}`);
		}

		return found;
	};
	const source: FocusSource = {
		rows: async () => tasks.map((task) => task.row),
		layout: async () => layoutOf(KANBAN_SPEC),
		reads: {
			task: async (key) => find(key).detail,
			questions: async () => [],
			packet: async () => null,
			hermes: async (key) => find(key).hermes ?? null,
		},
		writes: () => writes,
		projectName: () => "ExampleProject",
		now: () => 3 * 3_600_000,
	};

	return { source, calls };
};
