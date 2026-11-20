import type { ReviewDeps } from "./deps.js";
import { candidates } from "./select.js";
import { startReview } from "./start.js";
import { LAST_REVIEW } from "./types.js";

// Starts one review per project that has old backlog tasks; returns how many started.
export const beginReviews = async (deps: ReviewDeps): Promise<number> => {
	const now = deps.now();
	const skip = new Set([
		...deps.store.keptBacklogTasks(now),
		...deps.store.openBacklogFlags().map((flag) => flag.taskId),
	]);
	let started = 0;

	await deps.kv.set(LAST_REVIEW, now);

	for (const project of deps.store.listProjects()) {
		const picked = deps.reviewable(project.id)
			? candidates(deps.store.listTasks({ projectId: project.id }), skip, now)
			: [];

		if (picked.length > 0) {
			await startReview(
				deps,
				project.id,
				picked.map((task) => task.id),
			);
			started += 1;
		}
	}

	deps.changed();

	return started;
};
