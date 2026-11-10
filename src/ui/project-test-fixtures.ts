import { ALL_TRACKER, HealthState, type Tracker } from "../board/ui.js";

export const ALL: Tracker = { ...ALL_TRACKER };

// A real project as `projects` lists it; `extra` overrides any field.
export const project = (
	prefix: string,
	extra: Partial<Tracker> = {},
): Tracker => ({
	id: `id-${prefix}`,
	prefix,
	projectId: `proj_${prefix.toLowerCase()}`,
	projectName: `${prefix} project`,
	configured: true,
	machine: { id: null, name: "local" },
	archived: false,
	taskCount: 0,
	...extra,
});

export const MISSING: Tracker["health"] = {
	state: HealthState.BbMissing,
	detail: "bb project proj_x no longer exists",
};
