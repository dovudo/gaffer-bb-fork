import type { Effect, Flow, Task } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { PinnedSpecs, Serialize } from "./types.js";

export type Registration = {
	stages: Flow<BoardData>["stages"];
	effects: Record<string, Effect<BoardData>>;
};

// Builds the registration from the current store, bound to one load's Ports.
export type Registrar = () => Registration;

// What the engine keeps for versions: resolution, ordering, and an in-place re-registration.
// `refresh` uses the newest load's Registrar, not this Engine's; the caller holds REGISTRY_KEY.
export type Versions = {
	pinned: PinnedSpecs;
	serialize: Serialize;
	refresh: () => void;
};

// The effect `effectName` of the spec pinned in the snapshot `task`, or undefined when that spec lacks it.
export type PinnedEffect = (
	task: Task<BoardData>,
	effectName: string,
) => Effect<BoardData> | undefined;
