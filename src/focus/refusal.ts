// Why `decide` or `steer` ran nothing (ADR 0094); the value is the CLI's error code.
export enum Refusal {
	Unknown = "task_not_found",
	NotWaiting = "not_waiting",
	Changed = "ask_changed",
	NoChoice = "no_such_choice",
	Panel = "panel_only",
	NeedsText = "needs_text",
	NoText = "takes_no_text",
	Confirm = "needs_confirm",
	OwnerOnly = "owner_only",
	Refused = "refused",
}

export type Refused = { refusal: Refusal; message: string };

export type DecidePick = {
	n: number;
	text: string | null;
	confirm: boolean;
	// The wait's id from `queue`; null skips the check.
	id: string | null;
};
