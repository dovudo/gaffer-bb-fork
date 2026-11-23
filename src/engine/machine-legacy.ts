import type { Task } from "gaffer";
import { BlockKind } from "../blocks/index.js";
import { hostOf, linkLost } from "../effects/index.js";
import { type BoardData, type MachineWait, StageName } from "../flow/index.js";
import type { FlowSpec } from "../spec/index.js";
import type { Task as StoredTask } from "../store/index.js";
import { effectOf, stageOf } from "../versions/spec-read.js";
import type { Engine } from "./types.js";

// The stop reasons an older Gaffer parked a lost link with, and the block of the stage that lost it.
const LEGACY: [RegExp, BlockKind][] = [
	[/^verify did not run: /, BlockKind.Verify],
	[/^claim failed: /, BlockKind.Claim],
	[/^workdir failed: /, BlockKind.Workdir],
];

// A stop in needs_human that an older Gaffer made of a lost link (the engine now waits for the machine instead).
export const legacyLinkStop = (reason: string) =>
	LEGACY.some(([pattern]) => pattern.test(reason)) && linkLost(reason);

const stageRunning = (spec: FlowSpec, kind: BlockKind) =>
	Object.keys(spec.stages).find((stageId) => {
		const onEnter = stageOf(spec, stageId)?.onEnter;

		return onEnter !== undefined && effectOf(spec, onEnter)?.block === kind;
	});

// The stage to send such a task back to, by its pinned flow; null for any other task.
const legacyTarget = (engine: Engine, core: Task<BoardData>) => {
	const reason = core.data.reason ?? "";
	const kind = LEGACY.find(([pattern]) => pattern.test(reason))?.[1];
	const pinned = engine.versions.pinned.ofTask(core);

	return core.stageName !== StageName.NeedsHuman ||
		core.effectName ||
		core.data.machineWait ||
		!kind ||
		!legacyLinkStop(reason) ||
		!pinned.ok
		? null
		: (stageRunning(pinned.spec, kind) ?? null);
};

const VISITS_BACK_MS = 30 * 24 * 60 * 60_000;

// When the task entered needs_human (its open stage visit, ADR 0061); now without a record.
const parkedAt = (engine: Engine, task: StoredTask, now: number) =>
	engine.store
		.listStageVisits({ since: now - VISITS_BACK_MS, projectId: task.projectId })
		.find(
			(visit) =>
				visit.taskId === task.id &&
				visit.stage === StageName.NeedsHuman &&
				visit.leftAt === null,
		)?.enteredAt ?? now;

// Takes over an older park as a wait for the machine from its park time (ADR 0087): told already (it had its
// comment), retried at once when the machine is connected. Fenced on the counter under the project's key.
export const adoptLegacy = (
	engine: Engine,
	task: StoredTask,
	core: Task<BoardData>,
	now: number,
): Promise<Task<BoardData>> => {
	const target = legacyTarget(engine, core);

	if (!target) {
		return Promise.resolve(core);
	}

	return engine.versions.serialize(task.projectId, async () => {
		const fresh = await engine.core.getTask(core.id);

		if (
			!fresh ||
			fresh.counter !== core.counter ||
			!legacyTarget(engine, fresh)
		) {
			return fresh ?? core;
		}

		const reason = fresh.data.reason ?? "";
		const since = parkedAt(engine, task, now);
		const wait: MachineWait = {
			hostId: hostOf(reason) ?? "unknown",
			since,
			lastAt: since,
			tries: 1,
			nextAt: now,
			why: reason,
			visit: null,
			resumeTo: target,
			told: true,
		};

		await engine.core.update(fresh.id, (data) => ({
			...data,
			machineWait: wait,
		}));

		return { ...fresh, data: { ...fresh.data, machineWait: wait } };
	});
};
