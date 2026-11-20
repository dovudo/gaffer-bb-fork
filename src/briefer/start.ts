import { pickModel } from "../import/index.js";
import type { Store, TaskBrief } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import { retire } from "./archive.js";
import { contextOf } from "./facts.js";
import { BRIEFER_MODELS, brieferPreset, modelName } from "./models.js";
import { buildBriefPrompt } from "./prompt.js";
import { BRIEFER_ROLE, type Gathered } from "./types.js";

export type BrieferDeps = {
	store: Pick<
		Store,
		| "listBriefs"
		| "listOpenQuestions"
		| "queueBrief"
		| "carryBrief"
		| "startBrief"
		| "armBrief"
		| "setBriefThread"
		| "nudgeBrief"
		| "failBrief"
	>;
	threads: Threads;
	// The task's facts and where its briefer runs; an error when it cannot run (no project link, no directory).
	gather: (taskId: string) => Promise<Gathered | { error: string }>;
	now: () => number;
	warn: (message: string) => void;
};

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// Spawns the first briefer model bb offers; a model that is not offered or fails to start is passed over.
const spawnFirst = async (
	deps: BrieferDeps,
	row: TaskBrief,
	gathered: Gathered,
	hostId: string,
) => {
	const fails: string[] = [];

	for (const model of BRIEFER_MODELS) {
		const picked = await pickModel([model], deps.threads.catalog);

		if (!picked.ok) {
			fails.push(
				picked.error.replace(/^none of the models is available: /, ""),
			);
			continue;
		}

		try {
			const threadId = await deps.threads.spawn({
				projectId: gathered.place.bbProjectId,
				preset: brieferPreset(model, gathered.place.machineId),
				title: `Brief ${gathered.facts.key}`,
				prompt: buildBriefPrompt(gathered.facts),
				worktreePath: gathered.place.directory,
				hostId,
				metadata: { gafferRole: BRIEFER_ROLE, gafferTask: row.taskId },
				hidden: gathered.place.hidden,
			});

			return { threadId, model: modelName(model) };
		} catch (error) {
			fails.push(`${modelName(model)}: failed to start (${messageOf(error)})`);
		}
	}

	throw new Error(`no briefer model is available: ${fails.join("; ")}`);
};

// Starts the briefer of one queued brief. Anything that goes wrong gives the brief up; the card stays as it is.
export const startOne = async (deps: BrieferDeps, row: TaskBrief) => {
	const { store } = deps;

	if (!store.startBrief(row.taskId, row.counter, deps.now())) {
		return;
	}

	try {
		const gathered = await deps.gather(row.taskId);

		if ("error" in gathered) {
			throw new Error(gathered.error);
		}

		const context = JSON.stringify(contextOf(gathered.facts));

		store.armBrief(
			row.taskId,
			row.counter,
			context,
			gathered.facts.waitingSince,
		);

		const hostId = await deps.threads.resolveHostId(gathered.place.machineId);

		if (!hostId) {
			throw new Error("no connected host to run the briefer on");
		}

		const spawned = await spawnFirst(deps, row, gathered, hostId);

		// The stop moved on while the thread started: the new stop gets its own briefer.
		if (
			!store.setBriefThread(
				row.taskId,
				row.counter,
				spawned.threadId,
				spawned.model,
			)
		) {
			await retire(deps, spawned.threadId).catch(() => {});
		}
	} catch (error) {
		store.failBrief(row.taskId, row.counter, messageOf(error));
		deps.warn(`briefer of ${row.taskId}: ${messageOf(error)}`);
	}
};
