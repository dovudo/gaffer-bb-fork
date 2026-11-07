import { BlockKind } from "../blocks/index.js";
import { customParams } from "../effects/index.js";
import type { FlowSpec, SpecEffect } from "../spec/index.js";
import { canonicalJson } from "./canonical.js";

const lineOf = (effectName: string, effect: SpecEffect): string[] => {
	const parsed = customParams.safeParse(effect.params);

	if (!parsed.success) {
		return [];
	}

	const { script, command, timeoutSeconds } = parsed.data;
	const program =
		script !== undefined
			? `script .gaffer/effects/${script}.mjs`
			: `command ${JSON.stringify(command)}`;

	return [
		`custom effect ${effectName} runs ${program} (timeout ${timeoutSeconds}s)`,
	];
};

// One line per custom effect of next that current lacks or holds differently, so a person sees
// what will run before the apply (ADR 0033); an entry whose params do not parse is skipped.
export const customLines = (
	current: FlowSpec | null,
	next: FlowSpec,
): string[] =>
	Object.entries(next.effects).flatMap(([effectName, effect]) => {
		const before = current?.effects[effectName];
		const same =
			before !== undefined && canonicalJson(before) === canonicalJson(effect);

		return effect.block === BlockKind.Custom && !same
			? lineOf(effectName, effect)
			: [];
	});
