import { BlockKind } from "../blocks/index.js";
import { StageName } from "../flow/index.js";
import { ColumnRole } from "./column-role.js";
import { hasEffect, hasStage } from "./has.js";
import { reviewActionsOf } from "./review-actions.js";
import { rolesOf } from "./roles.js";
import type { FlowSpec } from "./types.js";

const blockOf = (spec: FlowSpec, effect: string) =>
	hasEffect(spec, effect) ? spec.effects[effect]?.block : undefined;

// The stages a plan approval sends the goal to (param `next`): the epic stage of the planner flows.
const goalStages = (spec: FlowSpec): ReadonlySet<string> =>
	new Set(
		Object.values(spec.effects).flatMap((effect) =>
			effect.block === BlockKind.ApprovePlan &&
			typeof effect.params.next === "string"
				? [effect.params.next]
				: [],
		),
	);

const wakes = (spec: FlowSpec, stageId: string) =>
	hasStage(spec, stageId) &&
	spec.stages[stageId]?.actions.some(
		(action) => blockOf(spec, action) === BlockKind.Wake,
	) === true;

const onEnterBlock = (spec: FlowSpec, stageId: string) => {
	const onEnter = hasStage(spec, stageId)
		? spec.stages[stageId]?.onEnter
		: undefined;

	return onEnter === undefined ? undefined : blockOf(spec, onEnter);
};

const CHECKING_BLOCKS: ReadonlySet<string> = new Set([
	BlockKind.Verify,
	BlockKind.AiReview,
	BlockKind.Evaluate,
	BlockKind.ApprovalGate,
]);

const DELIVERY_BLOCKS: ReadonlySet<string> = new Set([
	BlockKind.OpenPr,
	BlockKind.Merge,
]);

// The stage delivers the work: it opens the pull request or merges on entry, or it holds an open pull
// request (a CheckPr action). A stage the spec itself marks `attention: true` stays a person's stage.
const delivers = (spec: FlowSpec, stageId: string) => {
	if (!hasStage(spec, stageId) || spec.stages[stageId]?.attention === true) {
		return false;
	}

	return (
		DELIVERY_BLOCKS.has(onEnterBlock(spec, stageId) ?? "") ||
		spec.stages[stageId]?.actions.some(
			(action) => blockOf(spec, action) === BlockKind.CheckPr,
		) === true
	);
};

// The core's own fixed stage ids first (backlog, todo, done, canceled: the engine moves tasks by them), then
// by what the spec says: a goal stage (target of a plan approval), a delivery stage (pull request or merge),
// the owner accepts or sends back a finished result (reviewActionsOf, ADR 0082), a person is expected (rolesOf), a wake action (the stage waits for a time), the planner or a check runs on
// entry. Every other stage, known or not, is machine: gaffer builds there.
export const columnRoleOf = (spec: FlowSpec, stageId: string): ColumnRole => {
	const fixed = new Map<string, ColumnRole>([
		[StageName.Backlog, ColumnRole.Backlog],
		[StageName.Todo, ColumnRole.Queue],
		[StageName.Done, ColumnRole.TerminalDone],
		[StageName.Canceled, ColumnRole.TerminalCanceled],
	]).get(stageId);

	if (fixed !== undefined) {
		return fixed;
	}

	if (goalStages(spec).has(stageId)) {
		return ColumnRole.Goal;
	}

	if (delivers(spec, stageId)) {
		return ColumnRole.Pr;
	}

	if (reviewActionsOf(spec, stageId)) {
		return ColumnRole.Review;
	}

	if (rolesOf(spec, stageId).attention) {
		return ColumnRole.Attention;
	}

	if (wakes(spec, stageId)) {
		return ColumnRole.Waiting;
	}

	const entry = onEnterBlock(spec, stageId) ?? "";

	if (entry === BlockKind.Plan) {
		return ColumnRole.Planning;
	}

	return CHECKING_BLOCKS.has(entry) ? ColumnRole.Checking : ColumnRole.Machine;
};
