import type { BoardStore } from "../shared/index.js";

// The handler for a new task in Todo, opened in the panel once the server has it.
export const createTask =
	(store: BoardStore, openTask: (key: string | null) => void) =>
	async (title: string) => {
		try {
			const detail = await store.create(title);

			openTask(detail.task.key);
		} catch (cause) {
			store.report(cause);
		}
	};
