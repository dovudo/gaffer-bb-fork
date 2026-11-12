import { activityOf } from "./activity.js";
import { boardOf, layoutOfTracker } from "./all-reads.js";
import { ALL_TRACKER } from "./all-tracker.js";
import { attentionOf } from "./attention.js";
import { projectCapabilities } from "./capabilities.js";
import { detailByKey } from "./detail.js";
import { flowStatsRead } from "./flow-reads.js";
import type { FlowStatsInput, KeyInput, TrackerInput } from "./input-types.js";
import { stepsOf } from "./steps.js";
import type { BoardPorts } from "./types.js";
import type { Tracker } from "./ui.js";

const LOCAL = "local";

const capabilitiesOf = (ports: BoardPorts, projectId: string) => {
	const capabilities = projectCapabilities(ports, projectId);

	return capabilities ? { capabilities } : {};
};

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

// Tasks per project, closed ones too.
const countTasks = (ports: BoardPorts) => {
	const counts = new Map<string, number>();

	for (const task of ports.store.listTasks()) {
		counts.set(task.projectId, (counts.get(task.projectId) ?? 0) + 1);
	}

	return counts;
};

export const readHandlers = (ports: BoardPorts) => ({
	// The virtual "all projects" tracker first, then the projects in store order. Archived projects only on
	// request; each project's colour index is its place among all of them (ADR 0058).
	projects: async (input?: {
		includeArchived?: boolean | undefined;
	}): Promise<Tracker[]> => {
		const names = await machineNames(ports);
		const everyone = ports.store.listProjects();
		const counts = countTasks(ports);
		// Colours follow the order projects were created in, archived ones included: a new project or an
		// archived one never changes the colour of another.
		const byCreation = [...everyone].sort(
			// Stable sort: projects made in the same millisecond keep the list's prefix order.
			(a, b) => a.createdAt.localeCompare(b.createdAt),
		);
		const shown = everyone.filter(
			(project) => input?.includeArchived === true || !project.archivedAt,
		);
		const real = await Promise.all(
			shown.map(async (project) => {
				const archived = project.archivedAt !== null;
				const health =
					ports.health && !archived
						? { health: await ports.health.of(project) }
						: {};

				return {
					id: project.id,
					prefix: project.prefix,
					projectId: project.bbProjectId ?? project.id,
					projectName: project.name,
					configured: ports.store.settingsConfigured(project.id),
					machine: machineOf(ports, project.id, names),
					archived,
					colorIndex: byCreation.indexOf(project),
					taskCount: counts.get(project.id) ?? 0,
					...capabilitiesOf(ports, project.id),
					...health,
				};
			}),
		);

		return [{ ...ALL_TRACKER }, ...real];
	},
	board: (input: TrackerInput) => boardOf(ports, input.trackerId),
	layout: (input: TrackerInput) => layoutOfTracker(ports, input.trackerId),
	task: (input: KeyInput) => detailByKey(ports, input.key),
	activity: (input: TrackerInput) => activityOf(ports, input.trackerId),
	attention: () => attentionOf(ports),
	flowStats: (input: FlowStatsInput) => flowStatsRead(ports, input),
	steps: (input: KeyInput) => stepsOf(ports, input.key),
});
