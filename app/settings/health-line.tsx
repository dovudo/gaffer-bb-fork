import type { ReactNode } from "react";
import { healthBadge } from "../../src/ui/index.js";
import { HealthBadgeView, RelinkControl } from "../projects/index.js";
import { useProjects } from "../shared/index.js";

// The project's health with bb, the one-line fix and the Relink shortcut, under the settings title.
export const HealthLine = (props: { trackerId: string }): ReactNode => {
	const projects = useProjects();
	const tracker = projects.trackers.find((item) => item.id === props.trackerId);

	if (!tracker) {
		return null;
	}

	const fix = healthBadge(tracker.health)?.fix;

	return (
		<div className="flex flex-wrap items-start gap-2 text-xs">
			<HealthBadgeView health={tracker.health} />
			{fix && <span className="text-muted-foreground">{fix}</span>}
			<RelinkControl tracker={tracker} onLinked={projects.reload} />
		</div>
	);
};
