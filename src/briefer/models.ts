import type { Preset } from "../store/index.js";
import { BRIEFER_ROLE } from "./types.js";

export type BriefModel = { provider: string; model: string };

// The briefer and its fallback, tried in order like the AI reviewers: the first one bb offers runs.
export const BRIEFER_MODELS: readonly BriefModel[] = [
	{ provider: "claude-code", model: "claude-sonnet-5-5" },
	{ provider: "claude-code", model: "claude-opus-5-5" },
];

export const modelName = (model: BriefModel) =>
	`${model.provider}/${model.model}`;

// The briefer as a preset, on the machine of the task's project.
export const brieferPreset = (
	model: BriefModel,
	machineId: string | null,
): Preset => ({
	id: BRIEFER_ROLE,
	name: BRIEFER_ROLE,
	providerId: model.provider,
	modelId: model.model,
	reasoningLevel: "medium",
	permissionMode: "auto",
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId,
	instructions: "",
});
