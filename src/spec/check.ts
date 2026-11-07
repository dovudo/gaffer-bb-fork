import { checkColumns } from "./check-columns.js";
import { checkEffects } from "./check-effects.js";
import { checkStages } from "./check-stages.js";
import type { FlowSpec, Issue } from "./types.js";

// For a spec whose shape is valid; the issue order is part of the output.
export const checkSpec = (spec: FlowSpec): Issue[] => [
	...checkStages(spec),
	...checkEffects(spec),
	...checkColumns(spec),
];
