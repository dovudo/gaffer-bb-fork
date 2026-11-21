import type { Preset } from "../store/index.js";
import { MANAGER_MODEL, MANAGER_PROVIDER } from "./types.js";

// The manager as a preset: Claude Opus with the owner's usual auto permissions, like the planner and the builders.
export const MANAGER_PRESET: Preset = {
	id: "manager",
	name: "manager",
	providerId: MANAGER_PROVIDER,
	modelId: MANAGER_MODEL,
	reasoningLevel: "high",
	permissionMode: "auto",
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId: null,
	instructions: "",
};
