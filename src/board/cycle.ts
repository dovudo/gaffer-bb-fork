import { BlockKind } from "../blocks/index.js";
import {
	type Contract,
	CriterionStatus,
	mustsOf,
	readContract,
} from "../contract/index.js";
import { evaluateParams } from "../effects/index.js";
import { type BoardData, hasEvaluation, StageName } from "../flow/index.js";
import type { FlowSpec } from "../spec/index.js";
import type { Task } from "../store/index.js";
import { clip } from "../ui/cycle.js";
import { StopKind, stopKind } from "../ui/cycle-stop.js";
import type { Pinned } from "../versions/index.js";
import { type CoreTask, stageIdFor } from "./engine-tasks.js";
import type { CycleBrief, CycleView } from "./schema-cycle.js";
import type { BoardPorts } from "./types.js";

const HINT_LIMIT = 400;
const REASON_LIMIT = 1000;
// The block's own default, for a spec whose evaluate params cannot be read.
const DEFAULT_ROUNDS = 6;

// The pinned flow's evaluate effect: its round limit and the stage a `wait` verdict goes to; none without one.
const evaluateOf = (spec: FlowSpec) => {
	const entry = Object.values(spec.effects).find(
		(effect) => effect.block === BlockKind.Evaluate,
	);

	if (!entry) {
		return undefined;
	}

	const parsed = evaluateParams.safeParse(entry.params);

	return parsed.success
		? { maxRounds: parsed.data.maxRounds, wait: parsed.data.wait }
		: { maxRounds: DEFAULT_ROUNDS, wait: undefined };
};

// The cycle counts the musts, as the stall rule does (ADR 0062): a want never moves it.
const passedCount = (contract: Contract) =>
	mustsOf(contract).filter((item) => item.status === CriterionStatus.Passed)
		.length;

export type CycleInput = {
	data: BoardData;
	stageId: string;
	spec: FlowSpec;
	contract: Contract | undefined;
};

// The cycle of a task from its data, its pinned spec and its contract; null without any of the three.
export const buildCycle = (input: CycleInput): CycleView | null => {
	const { data, stageId, spec, contract } = input;
	const loop = evaluateOf(spec);

	if (!loop || !contract || !hasEvaluation(data)) {
		return null;
	}

	const waiting = loop.wait !== undefined && stageId === loop.wait;
	const parked = stageId === StageName.NeedsHuman;
	const done = data.evalRound ?? 0;
	const reason =
		parked && data.reason && stopKind(data.reason) !== StopKind.Other
			? clip(data.reason, REASON_LIMIT)
			: null;

	return {
		// A round is counted when it is judged, so the one in progress is the next.
		round: Math.min(loop.maxRounds, waiting || parked ? done : done + 1),
		maxRounds: loop.maxRounds,
		progress: {
			passed: passedCount(contract),
			total: mustsOf(contract).length,
		},
		history: data.evalProgress ?? [],
		stalled: data.evalStalled ?? 0,
		majorDrift: data.evalMajorDrift ?? 0,
		nextHint:
			!waiting && data.evalNext ? clip(data.evalNext, HINT_LIMIT) : null,
		waiting,
		waitUntil: waiting ? (data.waitUntil ?? null) : null,
		waitFor: waiting ? (data.waitFor ?? null) : null,
		stopReason: reason,
	};
};

// A task's cycle, reading the contract only when its data has loop counters under a readable pin. A contract
// that cannot be read gives none: the panel must open.
export const cycleOf = (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
	pinned: Pinned,
): CycleView | null => {
	if (!core || !pinned.ok || !hasEvaluation(core.data)) {
		return null;
	}

	try {
		return buildCycle({
			data: core.data,
			stageId: stageIdFor(task, core),
			spec: pinned.spec,
			contract: readContract(ports.store, task.id),
		});
	} catch {
		return null;
	}
};

export const briefOf = (cycle: CycleView): CycleBrief => ({
	round: cycle.round,
	maxRounds: cycle.maxRounds,
	passed: cycle.progress.passed,
	total: cycle.progress.total,
});
