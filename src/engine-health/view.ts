import { type CoreRuntime, CoreStatus } from "../core/index.js";
import type { Project } from "../store/index.js";
import type { LinkLog } from "./links.js";
import { type Parked, type ParkedEngine, parkedOnLink } from "./parked.js";
import {
	CoreState,
	type EngineHealthView,
	type MachineHealth,
} from "./types.js";

export type EngineHealthDeps = {
	runtime: () => CoreRuntime;
	engine: () => ParkedEngine | null;
	projects: () => Project[];
	// The project's machine (settings.machineId); null is the plugin's own machine.
	machineOf: (projectId: string) => string | null;
	links: LinkLog;
	hostNames: () => Promise<ReadonlyMap<string, string>>;
	warn: (message: string) => void;
};

const STATES: Record<CoreStatus, CoreState> = {
	[CoreStatus.Ready]: CoreState.Ready,
	[CoreStatus.Starting]: CoreState.Starting,
	[CoreStatus.Failed]: CoreState.Failed,
	[CoreStatus.Stopped]: CoreState.Stopped,
};

const coreOf = (runtime: CoreRuntime): EngineHealthView["core"] => ({
	state: STATES[runtime.status],
	message: runtime.message,
	attempt: runtime.retry?.attempt ?? null,
	nextAt: runtime.retry?.at ?? null,
});

const namesOf = async (deps: EngineHealthDeps) => {
	try {
		return await deps.hostNames();
	} catch {
		return new Map<string, string>();
	}
};

const parkedOf = async (deps: EngineHealthDeps): Promise<Parked[]> => {
	const engine = deps.engine();

	try {
		return engine ? await parkedOnLink(engine, deps.machineOf) : [];
	} catch (error) {
		deps.warn(`engine health: ${String(error)}`);

		return [];
	}
};

// The core's state, and per project machine the tasks waiting for its link and the lost calls of the last hour.
// A machine shows only when something is wrong with it.
export const engineHealth = async (
	deps: EngineHealthDeps,
): Promise<EngineHealthView> => {
	const parked = await parkedOf(deps);
	const stats = deps.links.stats();
	const names = await namesOf(deps);
	const machines = new Set([
		...parked.map((item) => item.machine),
		...stats.map((item) => item.machine),
	]);
	const projects = deps.projects().filter((item) => item.archivedAt === null);

	return {
		core: coreOf(deps.runtime()),
		machines: [...machines].map((machine): MachineHealth => {
			const waits = parked.filter((item) => item.machine === machine);
			const link = stats.find((item) => item.machine === machine);

			return {
				machine,
				machineName: names.get(machine) ?? null,
				projects: projects
					.filter((item) => deps.machineOf(item.id) === machine)
					.map((item) => item.prefix),
				waiting: waits.length,
				since:
					waits.length > 0
						? Math.min(...waits.map((item) => item.since))
						: null,
				drops: link?.drops ?? 0,
				errors: link?.errors ?? [],
			};
		}),
	};
};
