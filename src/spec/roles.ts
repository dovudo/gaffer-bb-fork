import { BlockKind } from "../blocks/index.js";
import { StageName } from "../flow/index.js";
import { hasEffect, hasStage } from "./has.js";
import { KANBAN_SPEC } from "./kanban.js";
import type { FlowSpec } from "./types.js";

// What a stage is for, read from the spec the task is pinned to and never from the stage's name (ADR 0048).
export type StageRoles = {
	// A builder agent works here: the stage's onEnter effect is a `build` block.
	builder: boolean;
	// A person is expected to act here (shown under "Нужно вам", pushed, counted in the sidebar).
	attention: boolean;
};

// Blocks only a person's action runs on a parked task: a review verdict, an answer, a plan verdict, a PR check.
const PERSON_BLOCKS: ReadonlySet<string> = new Set([
	BlockKind.Approve,
	BlockKind.Rework,
	BlockKind.Answer,
	BlockKind.ApprovePlan,
	BlockKind.RewritePlan,
	BlockKind.CheckPr,
]);

const blockOf = (spec: FlowSpec, effect: string) =>
	hasEffect(spec, effect) ? spec.effects[effect]?.block : undefined;

const stageOf = (spec: FlowSpec, stageId: string) =>
	hasStage(spec, stageId) ? spec.stages[stageId] : undefined;

const buildsIn = (spec: FlowSpec, stageId: string) => {
	const onEnter = stageOf(spec, stageId)?.onEnter;

	return onEnter !== undefined && blockOf(spec, onEnter) === BlockKind.Build;
};

// The stage's own `attention` wins; without it a stage calls for a person when it is the required
// needs_human stage or offers an action that only a person triggers. Specs written before the field
// exists (claude-sol v5) keep working for that reason.
const callsForPerson = (spec: FlowSpec, stageId: string) => {
	const stage = stageOf(spec, stageId);

	if (!stage) {
		return false;
	}

	return (
		stage.attention ??
		(stageId === StageName.NeedsHuman ||
			stage.actions.some((action) =>
				PERSON_BLOCKS.has(blockOf(spec, action) ?? ""),
			))
	);
};

export const rolesOf = (spec: FlowSpec, stageId: string): StageRoles => ({
	builder: buildsIn(spec, stageId),
	attention: callsForPerson(spec, stageId),
});

// The roles under a task's pin; an unreadable pin falls back to the built-in kanban spec.
export const rolesUnder = (
	pinned: { ok: true; spec: FlowSpec } | { ok: false },
	stageId: string,
): StageRoles => rolesOf(pinned.ok ? pinned.spec : KANBAN_SPEC, stageId);
