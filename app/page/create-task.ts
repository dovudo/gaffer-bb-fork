import type { BoardStore, Rpc } from "../shared/index.js";
import { writePersisted } from "../shared/index.js";
import type { GoalDraft, NewTaskDraft } from "./types-header.js";

// Where the "all projects" form remembers the last project a task went to.
export const LAST_PROJECT_KEY = "new-task-project";

// The handler for a new task, opened in the panel once the server has it. The project is remembered for
// the next task on the "all projects" board.
export const createTask =
	(store: BoardStore, openTask: (key: string | null) => void) =>
	async (draft: NewTaskDraft) => {
		try {
			const detail = await store.create({
				tracker: draft.tracker,
				title: draft.title,
				description: draft.description,
				start: draft.start,
			});

			writePersisted(LAST_PROJECT_KEY, draft.tracker);
			openTask(detail.task.key);
		} catch (cause) {
			store.report(cause);
			throw cause;
		}
	};

// The handler for a new goal: the server starts the planner, the goal opens in the panel.
export const createGoal =
	(rpc: Pick<Rpc, "call">, openTask: (key: string | null) => void) =>
	async (draft: GoalDraft) => {
		const { key } = await rpc.call("planCreate", {
			tracker: draft.tracker,
			goal: draft.goal,
			...(draft.notes === "" ? {} : { notes: draft.notes }),
		});

		writePersisted(LAST_PROJECT_KEY, draft.tracker);
		openTask(key);
	};
