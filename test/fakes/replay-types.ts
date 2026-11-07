import type { Context } from "gaffer";
import type { BoardData } from "../../src/flow/index.js";

// Where the replay fixture stops a launch: before a named step runs, or after it ran but before
// its result is stored (a crash inside the step).
export enum InterruptAt {
	Before = "before",
	After = "after",
}

// One ordered checkpoint of a replayed launch.
export type Checkpoint = { name: string; at: InterruptAt };

// One stored step result, at its position in the launch (DBOS's function ID).
export type StoredStep = { name: string; value: unknown };

// One replayed launch: `context` runs the effect; `ran` lists the keys whose work ran, in order;
// `stored` holds the stored step results in step order and is passed to the next launch to
// model a resume.
export type Replay = {
	context: Context<BoardData>;
	ran: string[];
	stored: StoredStep[];
};
