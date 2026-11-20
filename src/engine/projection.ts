import { FLOW_NAME, StageName } from "../flow/index.js";
import { rolesUnder } from "../spec/index.js";
import { backfill } from "./backfill.js";
import { CHANGED_CHANNEL } from "./call.js";
import { watchConflicts } from "./conflict.js";
import { followStage } from "./follow.js";
import { watchGoalBudgets } from "./goal-budget.js";
import { goalWatchState, watchGoals } from "./goal-watch.js";
import { outageState, watchOutages } from "./outage.js";
import { parkFailed } from "./park-failed.js";
import { prWatchState, watchPrs } from "./pr-watch.js";
import { watchQueue } from "./queue.js";
import { queueState } from "./queue-state.js";
import { scheduleDependencies } from "./schedule.js";
import { selfHealing } from "./self-healing.js";
import type { Engine } from "./types.js";
import { recordVisit } from "./visits.js";
import { wakeState, watchWakes } from "./wake.js";

const STATUS_CHANNEL = "gaffer-task-status";
const TOAST_STAGES: string[] = [
	StageName.Review,
	StageName.NeedsHuman,
	StageName.Done,
];

// The observer must never break the pass: its failure is reported and the pass goes on.
const observe = (engine: Engine, work: () => void) => {
	try {
		work();
	} catch (error) {
		engine.onError(error);
	}
};

// Returns one pass: it creates missing core tasks, then makes the store follow the core's stages.
export const createProjection = (engine: Engine) => {
	const prints = new Map<string, string>();
	const stages = new Map<string, string>();
	const warned = new Set<string>();
	const prWatch = prWatchState();
	const goalWatch = goalWatchState();
	const wakes = wakeState();
	const outages = engine.outages ?? outageState();
	const queue = queueState();
	// Tasks whose entry into a waiting stage was kept quiet because Gaffer heals the stop by itself.
	const quieted = new Set<string>();
	const announce = (
		task: { key: string; title: string },
		stage: string,
		attention: boolean,
	) =>
		engine.publish(STATUS_CHANNEL, {
			key: task.key,
			title: task.title,
			status: stage,
			attention,
		});

	return async () => {
		await backfill(engine);

		const cores = await engine.core.listTasks();

		for (const listed of cores) {
			const link = engine.store.findByCoreTask(listed.id);
			const task = link && engine.store.getTaskById(link.taskId);

			if (listed.flowName !== FLOW_NAME || !task) {
				continue;
			}

			// An effect that threw would hold the task silently: park it for a person first, so the
			// stage, the toast and the notifier below already see needs_human.
			const core = await parkFailed(engine, task, listed).catch((error) => {
				engine.onError(error);

				return listed;
			});

			followStage(engine, task, core);

			const quiet = selfHealing(engine, outages, task.id, core);

			observe(engine, () =>
				engine.observer?.task(
					task,
					core,
					rolesUnder(engine.versions.pinned.ofTask(core), core.stageName),
					quiet,
				),
			);

			// A quiet stop that Gaffer gave up on, still in the same stage: announced now.
			if (
				quieted.has(core.id) &&
				(quiet === false || core.stageName !== StageName.NeedsHuman)
			) {
				quieted.delete(core.id);

				if (core.stageName === StageName.NeedsHuman) {
					announce(task, core.stageName, true);
				}
			}

			const print = [
				core.stageName,
				core.effectName,
				core.effectState,
				core.lastError?.message,
				core.counter,
			].join("|");

			if (prints.get(core.id) === print) {
				continue;
			}

			prints.set(core.id, print);
			engine.publish(CHANGED_CHANNEL, {});

			observe(engine, () => recordVisit(engine, task.id, core));

			const before = stages.get(core.id);
			stages.set(core.id, core.stageName);

			// A stage that waits on a person by the task's own pinned flow counts too (ops `check`).
			const attention = rolesUnder(
				engine.versions.pinned.ofTask(core),
				core.stageName,
			).attention;

			if (
				before &&
				before !== core.stageName &&
				(TOAST_STAGES.includes(core.stageName) || attention)
			) {
				if (quiet) {
					quieted.add(core.id);
				} else {
					announce(task, core.stageName, attention);
				}
			}
		}

		// Dependencies first: a task they start shows up for the observer on the next pass.
		// A goal over its token budget holds its tasks that have not started (ADR 0076), before anything starts them.
		await watchGoalBudgets(engine).catch(engine.onError);
		await scheduleDependencies(engine, warned).catch(engine.onError);
		await watchQueue(engine, queue, cores).catch(engine.onError);
		await watchPrs(engine, prWatch, cores).catch(engine.onError);
		await watchGoals(engine, goalWatch).catch(engine.onError);
		await watchWakes(engine, wakes, cores).catch(engine.onError);
		await watchOutages(
			engine,
			outages,
			cores,
			engine.wake?.now() ?? Date.now(),
		).catch(engine.onError);
		await watchConflicts(engine, cores).catch(engine.onError);
		await engine.mirror?.(engine).catch(engine.onError);
		await engine.observer?.pass().catch(engine.onError);
	};
};
