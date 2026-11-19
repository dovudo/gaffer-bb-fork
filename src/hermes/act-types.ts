// What the owner can do with a mirrored card from Gaffer besides answering (ADR 0071).
export enum HermesAct {
	Open = "open",
	Recheck = "recheck",
	Dismiss = "dismiss",
	Snooze = "snooze",
	Done = "done",
}

// `message`: a refusal in plain Russian, or a note on what happened; null when there is nothing to add.
export type ActResult = { ok: boolean; message: string | null };
