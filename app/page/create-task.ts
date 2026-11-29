import type { BoardStore } from "../shared/index.js";
import { writePersisted } from "../shared/index.js";
import type { NewTaskDraft } from "./types-header.js";

// Where the "all projects" form remembers the last project a task went to.
export const LAST_PROJECT_KEY = "new-task-project";

// The handler for Skip interview: a backlog task with no contract, opened in the panel once the server has it. The project is remembered for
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
				...(draft.preset ? { preset: draft.preset } : {}),
			});

			writePersisted(LAST_PROJECT_KEY, draft.tracker);
			openTask(detail.task.key);
		} catch (cause) {
			store.report(cause);
			throw cause;
		}
	};
