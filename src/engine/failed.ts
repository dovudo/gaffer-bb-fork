import type { Task } from "gaffer";
import { type BoardData, type EffectError, StageName } from "../flow/index.js";
import { InternalEffect, type Pinned, stageOf } from "../versions/index.js";

const SHOWN = 500;

export const effectFailedReason = ({ effect, message }: EffectError) =>
	`Effect ${effect} crashed: ${message}`;

// The core keeps the last exception of an effect in `lastError` and never clears it for another effect's
// success (ADR 0013), so an old one lingers after the task moved on. This is the failure that is still the
// task's present state: nothing runs now, and the error belongs to the stage the task is in:
// - the stage's own onEnter effect (a success of it would have cleared the error), or
// - an action of the stage that ran after the task entered it (a move would have left the stage).
// null for a task that is parked or whose error is an old one. The effect is named as the pinned flow does.
export const currentFailure = (
	pinned: Pinned,
	core: Task<BoardData>,
): EffectError | null => {
	const { lastError } = core;
	const stage = pinned.ok ? stageOf(pinned.spec, core.stageName) : undefined;

	if (!lastError || !stage || core.effectName !== null) {
		return null;
	}

	const { onEnter } = stage;
	const effect =
		lastError.effectName === InternalEffect.Enter
			? onEnter
			: lastError.effectName;
	const entered = core.enteredAt + (onEnter ? 1 : 0);
	const belongs =
		effect !== undefined &&
		(effect === onEnter ||
			(stage.actions.includes(effect) && core.counter > entered));

	return belongs
		? { effect, message: lastError.message.slice(0, SHOWN) }
		: null;
};

// What the board shows for a task: the present failure, or the one the engine parked the task for.
export const shownFailure = (
	pinned: Pinned,
	core: Task<BoardData>,
): EffectError | null =>
	currentFailure(pinned, core) ??
	(core.stageName === StageName.NeedsHuman
		? (core.data.effectError ?? null)
		: null);

// A person must act: the effect failed and the task is not parked yet.
export const unparkedFailure = (
	pinned: Pinned,
	core: Task<BoardData>,
): EffectError | null =>
	core.stageName === StageName.NeedsHuman ? null : currentFailure(pinned, core);
