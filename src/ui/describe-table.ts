import type { Actor, Tone } from "./types.js";

export interface Simple {
	title: string;
	actor: Actor;
	tone: Tone;
	keepDetail: boolean;
}

const row = (
	title: string,
	actor: Actor,
	tone: Tone = "neutral",
	keepDetail = true,
): Simple => ({ title, actor, tone, keepDetail });

export const SIMPLE: Record<string, Simple> = {
	claimed: row("Picked up", "gaffer"),
	"attempt-failed": row("Attempt failed", "agent", "bad"),
	"triage-run": row("Triage started", "agent", "neutral", false),
	"unknown-type": row("Waiting: unknown type label", "gaffer", "warn"),
	"board-approved": row("Approved by you", "you", "good", false),
	approved: row("Approved by you", "you", "good", false),
	"changes-rejected": row(
		"Change request ignored: not from you",
		"gaffer",
		"warn",
	),
	"board-changes-requested": row(
		"You requested changes on the board",
		"you",
		"warn",
		false,
	),
	"changes-requested": row("You requested changes", "you", "warn"),
	"conflicts-resolving": row("Merging main into the branch", "gaffer"),
	"conflicts-resolved": row("Merge conflicts resolved", "agent", "good"),
	"merged-auto-resolve": row(
		"Merge conflicts resolved by an agent",
		"agent",
		"good",
	),
	"resolution-diff": row("Resolution diff", "agent"),
	rebuild: row("Rebuilding from main", "gaffer", "warn"),
	retry: row("Retrying from main", "gaffer", "warn", false),
	"board-resolve-requested": row(
		"You asked to resolve the conflicts",
		"you",
		"neutral",
		false,
	),
	"board-rebuild-requested": row(
		"You asked to rebuild with context",
		"you",
		"neutral",
		false,
	),
	adopted: row("Branch adopted", "you", "warn"),
	"revert-requested": row("Revert requested", "you", "warn", false),
	"revert-cancelled": row("Revert cancelled", "gaffer"),
	abandoned: row("Stopped", "gaffer", "warn"),
	error: row("Error", "gaffer", "bad"),
	"dispatch-error": row("Could not start", "gaffer", "bad"),
};

export const PHASE_TITLE: Record<string, string> = {
	claim: "Claiming",
	impl: "Building",
	verify: "Verify started",
	resolve: "Resolving merge conflicts",
	review: "Waiting for your review",
	merge: "Merging into main",
};
