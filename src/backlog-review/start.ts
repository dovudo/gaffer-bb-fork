import { BRIEFER_MODELS } from "../briefer/index.js";
import { pickModel } from "../import/index.js";
import type { Preset } from "../store/index.js";
import type { ReviewDeps } from "./deps.js";
import { buildReviewPrompt } from "./prompt.js";
import { type Gathered, REVIEW_ROLE } from "./types.js";

type Model = (typeof BRIEFER_MODELS)[number];

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// The review as a preset, on the machine of the project; the briefer's models (ADR 0079).
const reviewPreset = (model: Model, machineId: string | null): Preset => ({
	id: REVIEW_ROLE,
	name: REVIEW_ROLE,
	providerId: model.provider,
	modelId: model.model,
	reasoningLevel: "medium",
	permissionMode: "auto",
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId,
	instructions: "",
});

// Spawns the first model bb offers, hidden like the briefer; a model that is not offered or fails is passed over.
const spawnFirst = async (
	deps: ReviewDeps,
	gathered: Gathered,
	reviewId: number,
	hostId: string,
) => {
	const fails: string[] = [];

	for (const model of BRIEFER_MODELS) {
		const picked = await pickModel([model], deps.threads.catalog);

		if (!picked.ok) {
			fails.push(picked.error);
			continue;
		}

		try {
			const threadId = await deps.threads.spawn({
				projectId: gathered.place.bbProjectId,
				preset: reviewPreset(model, gathered.place.machineId),
				title: `Backlog review ${gathered.project.prefix}`,
				prompt: buildReviewPrompt(gathered),
				worktreePath: gathered.place.directory,
				hostId,
				metadata: { gafferRole: REVIEW_ROLE, gafferReview: reviewId },
				hidden: gathered.place.hidden,
			});

			return { threadId, model: `${model.provider}/${model.model}` };
		} catch (error) {
			fails.push(`${model.provider}/${model.model}: ${messageOf(error)}`);
		}
	}

	throw new Error(`no review model is available: ${fails.join("; ")}`);
};

// Starts the review of one project's old backlog; anything that goes wrong gives that review up.
export const startReview = async (
	deps: ReviewDeps,
	projectId: string,
	taskIds: string[],
) => {
	const reviewId = deps.store.addBacklogReview(projectId, taskIds, deps.now());

	try {
		const gathered = await deps.gather(projectId, taskIds);

		if ("error" in gathered) {
			throw new Error(gathered.error);
		}

		const hostId = await deps.threads.resolveHostId(gathered.place.machineId);

		if (!hostId) {
			throw new Error("no connected host to run the review on");
		}

		const spawned = await spawnFirst(deps, gathered, reviewId, hostId);

		deps.store.setBacklogReviewThread(
			reviewId,
			spawned.threadId,
			spawned.model,
		);
	} catch (error) {
		deps.store.failBacklogReview(reviewId, messageOf(error), deps.now());
		deps.warn(`backlog review of ${projectId}: ${messageOf(error)}`);
	}
};
