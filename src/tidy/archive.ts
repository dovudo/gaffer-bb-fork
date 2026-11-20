import { ThreadsMode } from "../settings/index.js";
import { MAX_TIDY_TRIES, TIDY_GRACE_MS, type TidyDeps } from "./types.js";

export type Closed = Map<string, { projectId: string; firstSeen: number }>;

const keeps = (deps: TidyDeps, projectId: string) =>
	deps.store.getSettings(projectId).threads === ThreadsMode.Keep;

// Since when each task is in its current stage: its open stage visit (ADR 0061).
const enteredAt = (deps: TidyDeps, now: number) =>
	new Map(
		deps.store
			.listStageVisits({ since: now })
			.filter((visit) => visit.leftAt === null)
			.map((visit) => [visit.taskId, visit.enteredAt]),
	);

// Archives the threads Gaffer started for tasks closed at least TIDY_GRACE_MS ago, at most `budget` of them; a
// task with none left is settled. Old closed tasks are caught the same way on the first passes (the backfill),
// and `tidied_at` keeps each thread to one archive. Returns the tasks that are settled now.
export const archiveClosed = async (
	deps: TidyDeps,
	closed: Closed,
	tries: Map<string, number>,
	budget: number,
): Promise<string[]> => {
	const now = deps.now();
	const since = closed.size > 0 ? enteredAt(deps, now) : new Map();
	const settled: string[] = [];
	let left = budget;

	for (const [taskId, { projectId, firstSeen }] of closed) {
		const start = since.get(taskId) ?? firstSeen;

		if (keeps(deps, projectId) || now - start < TIDY_GRACE_MS) {
			continue;
		}

		const threadIds = deps.store.listUntidiedThreads(taskId);

		for (const threadId of threadIds.slice(0, left)) {
			left -= 1;

			try {
				await deps.threads.archive(threadId);
				deps.store.markThreadTidied(threadId, now);
			} catch (error) {
				const count = (tries.get(threadId) ?? 0) + 1;

				tries.set(threadId, count);
				deps.warn(`tidy: could not archive ${threadId}: ${String(error)}`);

				if (count >= MAX_TIDY_TRIES) {
					deps.store.markThreadTidied(threadId, now);
				}
			}
		}

		if (deps.store.listUntidiedThreads(taskId).length === 0) {
			settled.push(taskId);
		}

		if (left <= 0) {
			break;
		}
	}

	return settled;
};
