import {
	noopPorts,
	type Ports,
	stopTaskThreads,
	storeProjects,
	taskSettings,
} from "../effects/index.js";
import { bindGit, realExec } from "../git/index.js";
import { portsOn, remoteMachines } from "../remote/index.js";
import { fencedScripts, realScripts, type Scripts } from "../script/index.js";
import { CommentKind, type Store } from "../store/index.js";
import { marksApplyOf } from "./marks-apply.js";
import type { Host } from "./types.js";

// The project's machine from its settings; unreadable settings read as this machine (the effect then
// reports the settings error itself).
const machineOf = (settings: Ports["settings"], taskId: string) => {
	try {
		return settings(taskId).machineId;
	} catch {
		return null;
	}
};

// The effects' ports of one plugin load. With a host entry, each launch gets the ports of its project's
// machine (src/remote/route.ts).
export const enginePorts = (host: Host, store: Store): Ports => {
	const fence = (scripts: Scripts) => fencedScripts(scripts, host.stopSignal);
	const settings = taskSettings(store);
	const ports: Ports = {
		...noopPorts,
		projects: storeProjects(store, host.sourcePath, host.sourceHosts),
		git: bindGit(realExec),
		scripts: fence(realScripts),
		settings,
		plans: host.plans ?? noopPorts.plans,
		agents: host.threads,
		store,
		threads: stopTaskThreads({ agents: host.threads, store }),
		...(host.reviewers ? { reviewers: host.reviewers } : {}),
		marksApply: marksApplyOf(store),
		...(host.machines ? { machines: { name: host.machines.name } } : {}),
		...(host.locks ? { locks: host.locks } : {}),
		...(host.detached ? { detached: host.detached } : {}),
		comment: (taskId: string, body: string, author = "Gaffer") => {
			store.addComment({
				taskId,
				kind: CommentKind.System,
				authorName: author,
				body,
			});
		},
	};

	if (!host.hostCall) {
		return ports;
	}

	const machines = remoteMachines(host.hostCall, fence);

	return {
		...ports,
		route: (taskId) => portsOn(ports, machineOf(settings, taskId), machines),
	};
};
