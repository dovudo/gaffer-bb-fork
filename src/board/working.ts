import { Stage } from "../store/index.js";

// Stages where the engine runs the task.
export const RUNNING: Stage[] = [
	Stage.Claiming,
	Stage.Building,
	Stage.Verifying,
	Stage.Merging,
];

// Stages where the task is in flight: running, or waiting on a person with a branch.
export const WORKING: Stage[] = [...RUNNING, Stage.Review, Stage.NeedsHuman];
