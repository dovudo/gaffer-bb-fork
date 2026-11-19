import type { z } from "zod";
import type { followUp, review, reviewItem } from "./schema.js";

// The Hermes plugin's unfinished-work review as `bb hermes review --json` prints it (schemaVersion 1), the part
// Gaffer reads (ADR 0071).

export enum RunState {
	Idle = "idle",
	Running = "running",
	Failed = "failed",
	Finished = "finished",
}

export enum Bucket {
	WaitingForMe = "waiting_for_me",
	HermesWorking = "hermes_working",
	Snoozed = "snoozed",
	Closed = "closed",
}

// What became of the message the card sent into the Hermes session.
export enum FollowUpState {
	None = "none",
	Working = "working",
	Replied = "replied",
	Asks = "asks",
	Failed = "failed",
}

export type HermesReview = z.infer<typeof review>;
export type HermesItem = z.infer<typeof reviewItem>;
export type FollowUp = z.infer<typeof followUp>;

// Why a call of the Hermes CLI did not give what was asked.
export enum FailureKind {
	// No `bb hermes` (the plugin is not installed or is off), or no `bb` at all.
	Missing = "missing",
	// The Hermes plugin has no `review` commands yet.
	Old = "old",
	// Hermes refused (a run already active, a Telegram turn, an unknown card) or failed.
	Refused = "refused",
	// `--wait` ran out of time; the run goes on.
	Timeout = "timeout",
	// The output was not what the README promises.
	Broken = "broken",
}

// `message` is plain Russian for the owner.
export type Failure = { kind: FailureKind; message: string };

export type Outcome<Value = unknown> =
	| { ok: true; value: Value }
	| { ok: false; failure: Failure };

// The owner's ways to close a card from Gaffer, as `review-close` takes them.
export enum CloseAct {
	Done = "done",
	Dismiss = "dismiss",
	Snooze = "snooze",
}
