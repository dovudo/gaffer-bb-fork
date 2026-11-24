import { FLOW_NAME, StageName } from "../flow/index.js";
import { rolesUnder } from "../spec/index.js";
import { backfill } from "./backfill.js";
import { CHANGED_CHANNEL } from "./call.js";
import { watchConflicts } from "./conflict.js";
import { followStage } from "./follow.js";
import { watchGoalBudgets } from "./goal-budget.js";
import { goalWatchState, watchGoals } from "./goal-watch.js";
import { watchMachineWaits } from "./machine-watch.js";
import { outageState, watchOutages } from "./outage.js";
import { parkFailed } from "./park-failed.js";
import { prWatchState, watchPrs } from "./pr-watch.js";
import { watchQueue } from "./queue.js";
import { queueState } from "./queue-state.js";
import { returnToast, reviewStage } from "./review-toast.js";
import { type RuleHolds, ruleHolds } from "./rule-hold.js";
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
	// Tasks whose entry into a waiting stage was kept quiet because Gaffer heals the stop by itself or an owner
	// rule may decide it, with that stage.
	const quieted = new Map<string, string>();
	const holds: RuleHolds = new Map();
	// Tasks whose return to work (ADR 0083) was toasted, with the return's time.
	const toasted = new Map<string, number>();
	const announce = (
		task: { key: string; title: string },
		stage: string,
		attention: boolean,
		review = false,
	) =>
		engine.publish(STATUS_CHANNEL, {
			key: task.key,
			title: task.title,
			status: stage,
			attention,
			review,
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
			const roles = rolesUnder(
				engine.versions.pinned.ofTask(core),
				core.stageName,
			);
			// Not announced yet: Gaffer heals it, or an owner rule may still decide it (ADR 0077).
			const held =
				quiet ||
				ruleHolds(
					engine,
					task,
					core,
					roles.attention,
					holds,
					engine.wake?.now() ?? engine.now?.() ?? Date.now(),
				);

			observe(engine, () =>
				engine.observer?.task(task, core, roles, quiet, held),
			);

			// A held stop that Gaffer gave up on or left to the owner, still in the same stage: announced now.
			const heldStage = quieted.get(core.id);

			if (
				heldStage !== undefined &&
				(held === false || core.stageName !== heldStage)
			) {
				quieted.delete(core.id);

				if (core.stageName === heldStage) {
					announce(
						task,
						core.stageName,
						roles.attention,
						reviewStage(engine.versions.pinned.ofTask(core), core.stageName),
					);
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
				if (held) {
					quieted.set(core.id, core.stageName);
				} else {
					announce(
						task,
						core.stageName,
						attention,
						reviewStage(engine.versions.pinned.ofTask(core), core.stageName),
					);
				}
			}

			const back =
				before && before !== core.stageName
					? returnToast(
							engine.store,
							toasted,
							task.id,
							engine.now?.() ?? Date.now(),
						)
					: null;

			if (back) {
				engine.publish(STATUS_CHANNEL, {
					key: task.key,
					title: task.title,
					status: "returned",
					...back,
				});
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
		await watchMachineWaits(
			engine,
			cores,
			engine.wake?.now() ?? engine.now?.() ?? Date.now(),
		).catch(engine.onError);
		await watchConflicts(engine, cores).catch(engine.onError);
		await engine.mirror?.(engine).catch(engine.onError);
		await engine.observer?.pass().catch(engine.onError);
	};
};
