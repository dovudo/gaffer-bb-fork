import { noSourceReason } from "../effects/index.js";
import type { Project } from "../store/index.js";
import type { CliDeps } from "./types.js";

// After `settings set --machine`: a warning when the project's linked bb project has no source on that
// machine, so its tasks would park in needs_human at launch (ADR 0049). The setting itself stays; null when
// the machine is fine, was not changed, or cannot be checked without the host lookup.
export const machineWarning = async (
	{ machine }: Pick<CliDeps, "machine">,
	project: Project,
	machineId: string | undefined,
): Promise<string | null> => {
	if (!machineId || !machine) {
		return null;
	}

	if (!project.bbProjectId) {
		return noSourceReason(project.prefix, machineId, null);
	}

	try {
		const hostIds = await machine.sourceHosts(
			project.bbProjectId,
			AbortSignal.timeout(10_000),
		);

		return hostIds.includes(machineId)
			? null
			: noSourceReason(project.prefix, machineId, project.bbProjectId);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);

		return `could not read the sources of bb project ${project.bbProjectId} to check machine ${machineId}: ${reason}`;
	}
};
