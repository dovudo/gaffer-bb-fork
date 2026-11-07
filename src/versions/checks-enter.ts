import type { FlowSpec } from "../spec/index.js";
import { hasOptions, specOptions } from "./options.js";
import { InternalEffect } from "./types.js";
import { unionOnEnter } from "./union.js";

// The onEnter names of one stage, across the specs that have it, with options.
const limitedOnEnters = (specs: FlowSpec[], stageId: string): string[] =>
	specs.flatMap((spec) => {
		const onEnter = Object.hasOwn(spec.stages, stageId)
			? spec.stages[stageId]?.onEnter
			: undefined;

		return onEnter && hasOptions(specOptions(spec)[onEnter]) ? [onEnter] : [];
	});

// A stage whose onEnter differs between versions registers `enter`, which has no options of its own,
// so an onEnter with a limit, group or retries would lose them.
export const checkOnEnters = (
	registered: FlowSpec[],
	spec: FlowSpec,
): string[] =>
	Object.keys(spec.stages).flatMap((stageId) => {
		const all = [...registered, spec];
		const limited = [...new Set(limitedOnEnters(all, stageId))];

		return unionOnEnter(all, stageId) === InternalEffect.Enter &&
			limited.length > 0
			? [
					`stages.${stageId}.onEnter: differs from another version, and ${limited.join(", ")} has a limit, group or retries`,
				]
			: [];
	});
