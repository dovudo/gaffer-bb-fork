import { archiveClosed, type Closed } from "./archive.js";
import { TIDY_BATCH, type TidyDeps, type TidyTask } from "./types.js";

export type Tidy = {
	task: (task: TidyTask) => void;
	pass: () => Promise<void>;
};

// Keeps bb's sidebar to the work in progress (ADR 0072): a done or canceled task's threads are archived after a
// grace, and a reopened task gets its builder thread back. Fed by the projection pass, one task at a time.
export const createTidy = (deps: TidyDeps): Tidy => {
	const closed: Closed = new Map();
	const settled = new Set<string>();
	const wasClosed = new Map<string, boolean>();
	const reopened = new Map<string, string>();
	const tries = new Map<string, number>();

	const reopen = async (taskId: string, threadId: string) => {
		if (!deps.store.listTidiedThreads(taskId).includes(threadId)) {
			return;
		}

		try {
			await deps.threads.unarchive(threadId);
			deps.store.markThreadTidied(threadId, null);
		} catch (error) {
			deps.warn(`tidy: could not unarchive ${threadId}: ${String(error)}`);
		}
	};

	return {
		task: ({ taskId, projectId, closed: isClosed, builderThreadId }) => {
			const before = wasClosed.get(taskId);

			wasClosed.set(taskId, isClosed);

			if (isClosed) {
				if (!closed.has(taskId) && !settled.has(taskId)) {
					closed.set(taskId, { projectId, firstSeen: deps.now() });
				}

				return;
			}

			closed.delete(taskId);
			settled.delete(taskId);

			// Reopened, or seen for the first time since the start (it may have been reopened meanwhile).
			if (before !== false && builderThreadId) {
				reopened.set(taskId, builderThreadId);
			}
		},
		pass: async () => {
			for (const [taskId, threadId] of reopened) {
				reopened.delete(taskId);
				await reopen(taskId, threadId);
			}

			for (const taskId of await archiveClosed(
				deps,
				closed,
				tries,
				TIDY_BATCH,
			)) {
				closed.delete(taskId);
				settled.add(taskId);
			}
		},
	};
};
