import type { Flow } from "gaffer";
import type { Composition } from "../blocks/index.js";
import type { BoardData } from "../flow/index.js";
import type { FlowSpec } from "./types.js";

// The core's stage rules: onEnter and the actions as `effects`.
export const stagesOf = (spec: FlowSpec): Flow<BoardData>["stages"] =>
	Object.fromEntries(
		Object.entries(spec.stages).map(([stageId, stage]) => [
			stageId,
			{
				...(stage.onEnter === undefined ? {} : { onEnter: stage.onEnter }),
				effects: stage.actions,
			},
		]),
	);

// Effect name to block reference, without labels and tones, for effectsOf.
export const compositionOf = (spec: FlowSpec): Composition =>
	Object.fromEntries(
		Object.entries(spec.effects).map(([effectName, entry]) => [
			effectName,
			{ block: entry.block, params: entry.params },
		]),
	);
