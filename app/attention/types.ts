import type { AcceptLook, AcceptRow } from "../../src/ui/index.js";

// A task of the dialog and how to answer it with option `index`: null when it went through, else the refusal.
export type Loaded = {
	row: AcceptRow;
	answer: (index: number) => Promise<string | null>;
};

// A task with the guard's verdict (guardOf): null when the dialog runs its recommendation, else why the owner
// looks at it himself.
export type AcceptItem = Loaded & { hold: AcceptLook | null };

export type BulkPick = { loaded: Loaded; index: number };

// Where the dialog is: asking «Уверены?», counting down before the first task, applying, or done.
export enum Phase {
	Ask = "ask",
	Wait = "wait",
	Run = "run",
	Done = "done",
}
