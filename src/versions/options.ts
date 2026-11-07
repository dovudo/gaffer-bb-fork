import type { Effect } from "gaffer";
import { effectsOf } from "../blocks/index.js";
import { noopPorts, type Ports } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import { compositionOf, type FlowSpec } from "../spec/index.js";

// What the core reads from a registered effect besides its run; fixed once registered (ADR 0017).
export type EffectOptions = Pick<
	Effect<BoardData>,
	"limit" | "group" | "retries"
>;

const optionsOf = ({
	limit,
	group,
	retries,
}: Effect<BoardData>): EffectOptions => ({
	...(limit === undefined ? {} : { limit }),
	...(group === undefined ? {} : { group }),
	...(retries === undefined ? {} : { retries }),
});

// Each effect's options as its block builds them; the ports never run.
export const specOptions = (
	spec: FlowSpec,
	ports: Ports = noopPorts,
): Record<string, EffectOptions> =>
	Object.fromEntries(
		Object.entries(effectsOf(ports, compositionOf(spec))).map(
			([effectName, effect]) => [effectName, optionsOf(effect)],
		),
	);

// Per effect name, each option from the first spec that sets it.
export const registeredOptions = (
	specs: FlowSpec[],
): Record<string, EffectOptions> => {
	const merged: Record<string, EffectOptions> = {};

	for (const spec of specs) {
		for (const [effectName, options] of Object.entries(specOptions(spec))) {
			merged[effectName] = { ...options, ...merged[effectName] };
		}
	}

	return merged;
};

export const hasOptions = (options: EffectOptions | undefined): boolean =>
	options !== undefined && Object.keys(options).length > 0;
