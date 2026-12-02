import { BlockKind } from "../blocks/index.js";
import { StageName } from "../flow/index.js";
import { hasEffect, hasStage } from "./has.js";
import { rolesOf } from "./roles.js";
import type { FlowSpec } from "./types.js";

// The owner's two answers to a finished result (ADR 0082): the stage's action that accepts it, the one that
// sends it back with a comment, and whether the result is a goal's plan.
export type ReviewActions = { accept: string; back: string; plan: boolean };

const ACCEPT_BLOCKS: ReadonlySet<string> = new Set([
	BlockKind.Approve,
	BlockKind.ApprovePlan,
]);

const BACK_BLOCKS: ReadonlySet<string> = new Set([
	BlockKind.Rework,
	BlockKind.RewritePlan,
]);

const effectOf = (spec: FlowSpec, effect: string) =>
	hasEffect(spec, effect) ? spec.effects[effect] : undefined;

// An approval, or a plain move to the core's done stage (ops `accept`).
const accepts = (spec: FlowSpec, effect: string) => {
	const entry = effectOf(spec, effect);

	return (
		entry !== undefined &&
		(ACCEPT_BLOCKS.has(entry.block) ||
			(entry.block === BlockKind.Goto && entry.params.stage === StageName.Done))
	);
};

const sendsBack = (spec: FlowSpec, effect: string) =>
	BACK_BLOCKS.has(effectOf(spec, effect)?.block ?? "");

// The stage's review actions when the owner decides on a finished result there: a stage that calls for a person
// (rolesOf), is not the core's needs_human, and offers both an accept and a send-back action. Undefined for
// every other stage, so a stage that only takes an answer or a retry stays under Needs you.
export const reviewActionsOf = (
	spec: FlowSpec,
	stageId: string,
): ReviewActions | undefined => {
	const stage = hasStage(spec, stageId) ? spec.stages[stageId] : undefined;

	if (
		!stage ||
		stageId === StageName.NeedsHuman ||
		!rolesOf(spec, stageId).attention
	) {
		return undefined;
	}

	const accept = stage.actions.find((action) => accepts(spec, action));
	const back = stage.actions.find((action) => sendsBack(spec, action));

	return accept !== undefined && back !== undefined
		? {
				accept,
				back,
				plan: effectOf(spec, accept)?.block === BlockKind.ApprovePlan,
			}
		: undefined;
};
