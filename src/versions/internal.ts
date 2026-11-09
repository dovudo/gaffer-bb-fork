import type { Effect } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import { stageOf } from "./spec-read.js";
import type { PinnedSpec, PinnedSpecs } from "./types.js";
import type { PinnedEffect } from "./types-registry.js";

// The readable pin of the run's snapshot; an unreadable one fails the run with its reason (lastError).
export const pinnedOf = (
	pinned: PinnedSpecs,
	task: Parameters<PinnedEffect>[0],
): PinnedSpec => {
	const read = pinned.ofTask(task);

	if (!read.ok) {
		throw new Error(read.reason);
	}

	return read;
};

// `enter`: the pinned spec's onEnter of task.stageName, or {} when it has none.
export const enterEffect = (
	pinned: PinnedSpecs,
	effectOf: PinnedEffect,
): Effect<BoardData> => ({
	run: async (context) => {
		const { spec } = pinnedOf(pinned, context.task);
		const onEnter = stageOf(spec, context.task.stageName)?.onEnter;
		const effect = onEnter && effectOf(context.task, onEnter);

		return effect ? effect.run(context) : {};
	},
});

// goto needs_human with reason `stage <stageName> was removed in flow version <n>`.
export const displaceEffect = (pinned: PinnedSpecs): Effect<BoardData> => ({
	run: async ({ task }) => {
		const { version } = pinnedOf(pinned, task);
		const reason = `stage ${task.stageName} was removed in flow version ${version ?? "built-in"}`;

		return {
			data: (latest) => ({ ...latest, reason }),
			goto: StageName.NeedsHuman,
		};
	},
});

// goto needs_human; the caller (the dependency scheduler) wrote data.reason first.
export const blockEffect = (): Effect<BoardData> => ({
	run: async () => ({ goto: StageName.NeedsHuman }),
});

// Returns {}: the accepted call itself moves the counter past the old pin.
export const repinEffect = (): Effect<BoardData> => ({
	run: async () => ({}),
});
