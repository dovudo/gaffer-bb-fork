import { HealthState, type Tracker } from "../board/ui.js";

export enum BadgeTone {
	Ok = "ok",
	Bad = "bad",
	Warn = "warn",
	Muted = "muted",
}

// What the Projects panel and the settings header show for a project's health (ADR 0058).
export type HealthBadge = {
	label: string;
	tone: BadgeTone;
	// The server's detail, else a default line; shown as the tooltip.
	tip: string;
	// The one-line fix, or null when there is nothing to fix.
	fix: string | null;
};

export const PICKER_MISSING = "(bb project missing)";

export const healthBadge = (health: Tracker["health"]): HealthBadge | null => {
	if (!health) {
		return null;
	}

	const detail = health.detail;

	switch (health.state) {
		case HealthState.Ok:
			return {
				label: "bb ok",
				tone: BadgeTone.Ok,
				tip: "The linked bb project is readable",
				fix: null,
			};
		case HealthState.BbMissing:
			return {
				label: "bb project missing",
				tone: BadgeTone.Bad,
				tip: detail ?? "The linked bb project no longer exists in bb",
				fix: "Relink it to a bb project that exists.",
			};
		case HealthState.NoSourceOnMachine:
			return {
				label: "no source on machine",
				tone: BadgeTone.Warn,
				tip: detail ?? "The linked bb project has no source on the machine",
				fix: "Relink it to a bb project that has a source there.",
			};
		default:
			return {
				label: "health unknown",
				tone: BadgeTone.Muted,
				tip:
					detail ??
					"bb could not be asked; this is not an error of the project",
				fix: null,
			};
	}
};

// A project whose bb project is gone: nothing can start in it.
export const isBbMissing = (tracker: Pick<Tracker, "health">) =>
	tracker.health?.state === HealthState.BbMissing;
