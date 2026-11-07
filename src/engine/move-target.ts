import { type FlowSpec, hasStage } from "../spec/index.js";

// Step 1's refusal: undefined when `target` is a stage of the spec, else
// `Gaffer: <target> is not a stage in flow version <version ?? "built-in">`; a null version prints `built-in`.
export const unknownStageReason = (
	spec: FlowSpec,
	version: number | null,
	target: string,
): string | undefined =>
	hasStage(spec, target)
		? undefined
		: `Gaffer: ${target} is not a stage in flow version ${version ?? "built-in"}`;
