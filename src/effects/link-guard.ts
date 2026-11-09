import type { Settings } from "../settings/index.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run } from "./say.js";

const hint = (prefix: string) =>
	`bb gaffer-bb project link --project ${prefix} --bb-project <proj_id>`;

// Why a project that runs on a machine cannot start an agent there, written for the person who finds the
// task in needs_human. Names the command that repairs it.
export const noSourceReason = (
	prefix: string,
	machineId: string,
	bbProjectId: string | null,
) =>
	bbProjectId
		? `project ${prefix} runs on machine ${machineId}, but its linked bb project ${bbProjectId} has no source on that machine, so no agent can start there. Link the project to a bb project that has a source on ${machineId}: ${hint(prefix)}`
		: `project ${prefix} runs on machine ${machineId}, but it is not linked to a bb project, so no agent can start there. Link it to a bb project that has a source on ${machineId}: ${hint(prefix)}`;

// Before a launch spawns anything: null when the project runs on this machine, when the host lookup is not
// wired, or when the linked bb project has a source on the project's machine; else the reason to park the
// task with (ADR 0049). A lookup that fails is a reason too: bb refuses such a launch with an HTTP 400.
export const linkProblem = async (
	ports: Ports,
	run: Run,
	settings: Settings,
): Promise<string | null> => {
	const { machineId } = settings;
	const lookup = ports.projects.sourceHosts;

	if (!machineId || !lookup) {
		return null;
	}

	const found = await run.step("linked sources", async (signal) => {
		try {
			return await lookup(run.task.data.taskId, signal);
		} catch (error) {
			return { error: messageOf(error) };
		}
	});

	if ("error" in found) {
		return `could not read the sources of the linked bb project, so the machine ${machineId} cannot be checked: ${found.error}`;
	}

	return found.hostIds.includes(machineId)
		? null
		: noSourceReason(found.prefix, machineId, found.bbProjectId);
};
