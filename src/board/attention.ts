import { pinResolver, taskPinned, unparkedFailure } from "../engine/index.js";
import { rolesUnder } from "../spec/index.js";
import { Stage } from "../store/index.js";
import { engineTasks } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

// The custom stages the sidebar counts under a name of their own (ADR 0042, 0046). The stored stage does
// not follow a custom stage, so these are counted from the core's stages.
const PR_OPEN = "pr_open";
const PLAN_REVIEW = "plan_review";
const NAMED: readonly string[] = [
	Stage.Review,
	Stage.NeedsHuman,
	PR_OPEN,
	PLAN_REVIEW,
];

// What waits for a person. needsHuman, prOpen and planReview are stages by name; `review` is the review
// stage plus every other stage a task's own pin marks as calling for a person (ops `check`).
export const attentionOf = async (ports: BoardPorts) => {
	const tasks = ports.store.listTasks();
	const cores = await engineTasks(ports);
	const resolver = pinResolver(ports.store, ports.engine());
	const live = [...cores.values()];
	const inStage = (stage: string) =>
		live.filter((core) => core.stageName === stage).length;
	const elsewhere = live.filter(
		(core) =>
			!NAMED.includes(core.stageName) &&
			rolesUnder(resolver.ofTask(core), core.stageName).attention,
	).length;
	// A task whose effect threw waits on a person even before the engine parks it (needs_human).
	const failed = tasks.filter((task) => {
		const core = cores.get(task.id);

		return (
			core &&
			unparkedFailure(taskPinned(ports.store, resolver, task, core), core)
		);
	});

	return {
		needsHuman:
			tasks.filter((task) => task.stage === Stage.NeedsHuman).length +
			failed.filter((task) => task.stage !== Stage.NeedsHuman).length,
		review:
			tasks.filter((task) => task.stage === Stage.Review).length + elsewhere,
		prOpen: inStage(PR_OPEN),
		planReview: inStage(PLAN_REVIEW),
	};
};
