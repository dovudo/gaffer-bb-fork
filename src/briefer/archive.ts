import { BriefState, type TaskBrief } from "../store/index.js";
import type { BrieferDeps } from "./start.js";

// A failed archive is tried again after this long, this many times in all.
export const ARCHIVE_RETRY_MS = 10_000;
export const MAX_ARCHIVE_TRIES = 3;

export type Archived = Map<
	string,
	{ tries: number; at: number; done: boolean }
>;

const finished = (row: TaskBrief) =>
	row.state === BriefState.Ready || row.state === BriefState.Failed;

// A stopped, then archived thread leaves the owner's sidebar ("Brief OC-7"). Best effort.
export const retire = (deps: BrieferDeps, threadId: string) =>
	deps.threads
		.stop(threadId)
		.catch(() => {})
		.then(() => deps.threads.archive(threadId));

// The thread of a brief that is ready or given up has nothing more to do: it is archived, a given-up one stopped
// first. Each thread once; a failure is tried again a few times. Not awaited, so the pass is not held up.
export const archiveFinished = (
	deps: BrieferDeps,
	rows: readonly TaskBrief[],
	archived: Archived,
) => {
	const now = deps.now();

	for (const row of rows) {
		const { threadId } = row;
		const seen = threadId ? archived.get(threadId) : undefined;

		if (
			!threadId ||
			!finished(row) ||
			seen?.done ||
			(seen &&
				(seen.tries >= MAX_ARCHIVE_TRIES || now - seen.at < ARCHIVE_RETRY_MS))
		) {
			continue;
		}

		const tries = (seen?.tries ?? 0) + 1;
		const archive =
			row.state === BriefState.Failed
				? retire(deps, threadId)
				: deps.threads.archive(threadId);

		archived.set(threadId, { tries, at: now, done: false });
		void archive.then(
			() => archived.set(threadId, { tries, at: now, done: true }),
			() => {},
		);
	}
};
