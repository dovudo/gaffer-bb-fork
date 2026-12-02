import type { Preset } from "../store/index.js";
import type { NewTaskOptions } from "./contract-new-task.js";
import { machineChoices } from "./new-task-machines.js";
import { presetLabel } from "./task-model.js";
import type { BoardPorts } from "./types.js";

const LOCAL = "local";
const choice = (preset: Preset) => ({
	name: preset.name,
	label: presetLabel(preset),
});

const settingsOf = (ports: BoardPorts, projectId: string) => {
	try {
		return ports.store.getSettings(projectId);
	} catch {
		return null;
	}
};

// The machines that hold the project's repository: the sources of its linked bb project (ADR 0049); null when
// that cannot be read, or the project is not linked (its repository path says nothing about other machines).
const repoHostsOf = async (ports: BoardPorts, bbProjectId: string | null) => {
	if (!bbProjectId || !ports.sourceHosts) {
		return null;
	}

	return ports
		.sourceHosts(bbProjectId, AbortSignal.timeout(10_000))
		.catch(() => null);
};

// The choices of the New task window for one project (ADR 0092).
export const newTaskOptionsOf = async (
	ports: BoardPorts,
	projectId: string,
): Promise<NewTaskOptions> => {
	const { store } = ports;
	const project = store.getProject(projectId);

	if (!project) {
		throw new Error(`Gaffer: project ${projectId} not found`);
	}

	const settings = settingsOf(ports, projectId);
	const own = settings?.presetName
		? store.getPreset(settings.presetName)
		: undefined;
	const hosts = (await ports.hostNames?.().catch(() => null)) ?? new Map();
	const here =
		settings?.machineId ??
		(await ports.threads.resolveHostId(null).catch(() => undefined)) ??
		null;

	return {
		projectPreset: own ? choice(own) : null,
		presets: store.listPresets().map(choice),
		machines: machineChoices({
			project: {
				id: here,
				name: here === null ? LOCAL : (hosts.get(here) ?? here),
			},
			hosts,
			repoHosts: await repoHostsOf(ports, project.bbProjectId),
		}),
	};
};
