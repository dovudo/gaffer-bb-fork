import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";

// The blocks that start an agent and so may name the preset it runs with (ADR 0042).
const PRESET_BLOCKS: string[] = [BlockKind.Build, BlockKind.Investigate];

// One line per effect whose `preset` param names a preset that does not exist; the spec's own schema
// has already checked the param is a string.
export const presetIssues = (
	spec: FlowSpec,
	exists: (name: string) => boolean,
): string[] =>
	Object.entries(spec.effects).flatMap(([name, effect]) => {
		const preset = effect.params.preset;

		return PRESET_BLOCKS.includes(effect.block) &&
			typeof preset === "string" &&
			!exists(preset)
			? [
					`effects.${name}.params.preset: preset "${preset}" not found; create it with bb gaffer-bb preset create`,
				]
			: [];
	});
