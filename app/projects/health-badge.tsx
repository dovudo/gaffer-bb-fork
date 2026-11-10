import type { Tracker } from "../../src/board/ui.js";
import { BadgeTone, healthBadge } from "../../src/ui/index.js";

const TONE: Record<BadgeTone, string> = {
	[BadgeTone.Ok]: "border-emerald-500/40 bg-emerald-500/10 text-emerald-500",
	[BadgeTone.Bad]: "border-destructive/50 bg-destructive/10 text-destructive",
	[BadgeTone.Warn]: "border-amber-400/40 bg-amber-400/10 text-amber-400",
	[BadgeTone.Muted]: "border-border text-muted-foreground",
};

// A project's health with bb as a small badge; the server's detail is the tooltip. Nothing for an older
// server that sends no health.
export const HealthBadgeView = (props: { health: Tracker["health"] }) => {
	const badge = healthBadge(props.health);

	if (!badge) {
		return null;
	}

	return (
		<span
			title={badge.tip}
			className={`inline-flex h-5 items-center rounded-full border px-2 text-[11px] ${TONE[badge.tone]}`}
		>
			{badge.label}
		</span>
	);
};
