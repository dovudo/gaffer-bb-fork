import type { Effect } from "gaffer";
import { effectsOf } from "../blocks/index.js";
import type { Ports } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import { compositionOf } from "../spec/index.js";
import { pinnedOf } from "./internal.js";
import type { Pin, PinnedSpecs } from "./types.js";
import type { PinnedEffect } from "./types-registry.js";

// Each version's effects are built once, with one load's ports, the first time a run needs them.
export const pinnedEffects = (
	ports: Ports,
	pinned: PinnedSpecs,
): PinnedEffect => {
	const built = new Map<Pin, Record<string, Effect<BoardData>>>();

	return (task, effectName) => {
		const read = pinnedOf(pinned, task);
		const effects =
			built.get(read.pin) ?? effectsOf(ports, compositionOf(read.spec));
		built.set(read.pin, effects);

		return Object.hasOwn(effects, effectName) ? effects[effectName] : undefined;
	};
};
