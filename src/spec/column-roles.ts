import { BlockKind } from "../blocks/index.js";
import { StageName } from "../flow/index.js";
import { ColumnRole } from "./column-role.js";
import { hasEffect, hasStage } from "./has.js";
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

// The core's own fixed stage ids first (backlog, todo, done, canceled: the engine moves tasks by them), then
// by what the spec says: a goal stage (target of a plan approval), a person is expected (rolesOf), a wake
// action (the stage waits for a time). Every other stage, known or not, is machine: gaffer works there.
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

	if (rolesOf(spec, stageId).attention) {
		return ColumnRole.Attention;
	}

	if (wakes(spec, stageId)) {
		return ColumnRole.Waiting;
	}

	return ColumnRole.Machine;
};
