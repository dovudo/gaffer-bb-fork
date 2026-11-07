import type { Ports } from "../effects/index.js";
import {
	dispatchers,
	type PinnedSpecs,
	type Registration,
	unionStages,
} from "../versions/index.js";

// The union of KANBAN_SPEC and every readable stored version, dispatching by pin (ADR 0017): stages from
// unionStages, effects from dispatchers, which already include the internal enter, displace and repin.
// An unreadable version is left out and warned about once per call; load and every refresh call it again.
export const registration = (
	ports: Ports,
	pinned: PinnedSpecs,
	warn: (message: string) => void,
): Registration => {
	const specs = pinned.all().flatMap((read) => {
		if (read.ok) {
			return [read.spec];
		}

		warn(`flow registration skips ${read.reason}`);

		return [];
	});

	return {
		stages: unionStages(specs),
		effects: dispatchers(ports, pinned, specs),
	};
};
