import { activityOf } from "./activity.js";
import { boardOf, layoutOfTracker } from "./all-reads.js";
import { ALL_TRACKER } from "./all-tracker.js";
import { attentionOf } from "./attention.js";
import { detailByKey } from "./detail.js";
import type { KeyInput, TrackerInput } from "./input-types.js";
import { stepsOf } from "./steps.js";
import type { BoardPorts } from "./types.js";

const LOCAL = "локально";

const machineNames = (ports: BoardPorts) =>
	ports.hostNames
		? ports.hostNames().catch(() => new Map<string, string>())
		: Promise.resolve(new Map<string, string>());

// The project's machine with its bb name; unreadable settings read as this machine.
const machineOf = (
	ports: BoardPorts,
	projectId: string,
	names: ReadonlyMap<string, string>,
) => {
	let id: string | null = null;

	try {
		id = ports.store.getSettings(projectId).machineId;
	} catch {
		id = null;
	}

	return { id, name: id === null ? LOCAL : (names.get(id) ?? id) };
};

export const readHandlers = (ports: BoardPorts) => ({
	// The virtual "all projects" tracker first, then the projects in store order.
	projects: async () => {
		const names = await machineNames(ports);

		return [
			{ ...ALL_TRACKER },
			...ports.store.listProjects().map((project) => ({
				id: project.id,
				prefix: project.prefix,
				projectId: project.bbProjectId ?? project.id,
				projectName: project.name,
				configured: ports.store.settingsConfigured(project.id),
				machine: machineOf(ports, project.id, names),
			})),
		];
	},
	board: (input: TrackerInput) => boardOf(ports, input.trackerId),
	layout: (input: TrackerInput) => layoutOfTracker(ports, input.trackerId),
	task: (input: KeyInput) => detailByKey(ports, input.key),
	activity: (input: TrackerInput) => activityOf(ports, input.trackerId),
	attention: () => attentionOf(ports),
	steps: (input: KeyInput) => stepsOf(ports, input.key),
});
