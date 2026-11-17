import { BlockKind } from "../blocks/index.js";
import { startActionOf } from "../deps/index.js";
import { DragRule, type FlowSpec, rolesOf } from "../spec/index.js";
import { effectOf, stageOf } from "../versions/spec-read.js";

// A stage a task waits in before work: it has an action that starts work and no effect of its own, and no
// person is expected to act there (a parked task has a restart, and is not queued).
const waitsToStart = (spec: FlowSpec, stageId: string) =>
	stageOf(spec, stageId)?.onEnter === undefined &&
	startActionOf(spec, stageId) !== undefined &&
	!rolesOf(spec, stageId).attention;

const gotoTargets = (spec: FlowSpec, stageId: string) =>
	(stageOf(spec, stageId)?.actions ?? []).flatMap((action) => {
		const entry = effectOf(spec, action);
		const target = entry?.params.stage;

		return entry?.block === BlockKind.Goto && typeof target === "string"
			? [target]
			: [];
	});

// The flow's queue stage, read from the spec and never from a name: of the stages that wait to start, the
// backlog is the one whose own action (plan) goes on to another of them; the queue is the single one left. A
// flow with no such stage, or with several, has no queue (so the engine starts nothing).
export const queueStageOf = (spec: FlowSpec): string | undefined => {
	const waiting = Object.keys(spec.stages).filter((id) =>
		waitsToStart(spec, id),
	);
	const queues = waiting.filter(
		(id) =>
			!gotoTargets(spec, id).some((to) => to !== id && waiting.includes(to)),
	);

	return queues.length === 1 ? queues[0] : undefined;
};

const dragOf = (spec: FlowSpec, stageId: string) =>
	spec.columns.find((column) => column.stage === stageId)?.drag;

// A stage where the machine works: an effect of its own runs there, or (without one) a person can only stop
// it. A stage that waits for a person, a timed wait and the stages of a finished or parked task do not count.
export const runningStage = (spec: FlowSpec, stageId: string): boolean => {
	const stage = stageOf(spec, stageId);

	if (
		!stage ||
		rolesOf(spec, stageId).attention ||
		stage.actions.some(
			(action) => effectOf(spec, action)?.block === BlockKind.Wake,
		)
	) {
		return false;
	}

	const drag = dragOf(spec, stageId);

	return stage.onEnter !== undefined || drag === DragRule.Stop;
};

// The action of a stage that moves a task into the flow's queue stage (`plan` from the backlog), if any.
export const queueActionOf = (
	spec: FlowSpec,
	stageId: string,
): string | undefined => {
	const queue = queueStageOf(spec);

	return (stageOf(spec, stageId)?.actions ?? []).find((action) => {
		const entry = effectOf(spec, action);

		return (
			queue !== undefined &&
			entry?.block === BlockKind.Goto &&
			entry.params.stage === queue
		);
	});
};
