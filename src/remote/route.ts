import type { Ports } from "../effects/ports.js";
import { bindGit, type Git } from "../git/index.js";
import type { Scripts } from "../script/index.js";
import type { Threads } from "../threads/index.js";
import { type HostCall, remoteExec, remoteScripts } from "./client.js";

// Git and scripts of one machine, made once per host id.
export type Machines = {
	git: (hostId: string) => Git;
	scripts: (hostId: string) => Scripts;
};

export const remoteMachines = (
	host: HostCall,
	fence: (scripts: Scripts) => Scripts = (scripts) => scripts,
): Machines => {
	const gits = new Map<string, Git>();
	const scripts = new Map<string, Scripts>();
	const memo = <Value>(
		map: Map<string, Value>,
		key: string,
		make: () => Value,
	) => {
		const found = map.get(key);

		if (found) {
			return found;
		}

		const made = make();

		map.set(key, made);

		return made;
	};

	return {
		git: (hostId) =>
			memo(gits, hostId, () => bindGit(remoteExec(host, hostId))),
		scripts: (hostId) =>
			memo(scripts, hostId, () => fence(remoteScripts(host, hostId))),
	};
};

export const mismatch = (preset: string, project: string) =>
	`the preset runs on machine ${preset} but the project's worktrees are on ${project}: clear the preset's machine or set the project's machine to it (bb gaffer-bb settings set --machine ${preset})`;

// Agents always start where the worktree is: the project's machine, or this machine for a local project.
// A preset pinned to another machine is refused instead of starting an agent that cannot see the worktree.
export const pinnedAgents = (
	agents: Threads,
	machine: string | null,
): Threads => ({
	...agents,
	resolveHostId: async (presetMachine) => {
		const here = machine ?? (await agents.resolveHostId(null));

		if (presetMachine && here && presetMachine !== here) {
			throw new Error(mismatch(presetMachine, here));
		}

		return here;
	},
});

// The ports of one task: git, scripts and agents of its project's machine (null: this machine).
export const portsOn = (
	{ route: _route, ...ports }: Ports,
	machine: string | null,
	machines: Machines,
): Ports =>
	machine === null
		? { ...ports, agents: pinnedAgents(ports.agents, null) }
		: {
				...ports,
				git: machines.git(machine),
				scripts: machines.scripts(machine),
				agents: pinnedAgents(ports.agents, machine),
			};
