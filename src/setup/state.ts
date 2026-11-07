import { KANBAN_SPEC } from "../spec/index.js";
import { activeOf } from "./active.js";
import { localTarget } from "./draft-target.js";
import type { SetupPorts } from "./types.js";
import type { SetupState } from "./types-rpc.js";

// Throws `Gaffer: project <id> not found`. Local reads only: no sourcePath or host call.
// version and flowName as setupStateOutput says: flowName is null when the stored version is unreadable.
export const setupState = (
	ports: SetupPorts,
	trackerId: string,
): SetupState => {
	const { store } = ports;

	if (!store.getProject(trackerId)) {
		throw new Error(`Gaffer: project ${trackerId} not found`);
	}

	const version = store.latestFlowVersion(trackerId)?.version ?? null;
	const hasTasks = store.listTasks({ projectId: trackerId }).length > 0;
	const active = activeOf(ports, trackerId);
	const target = localTarget(store, trackerId);

	return {
		needsFlow: version === null && !hasTasks,
		implicitFlow: version === null && hasTasks,
		configured: store.settingsConfigured(trackerId),
		version,
		flowName: active.ok ? active.spec.name : null,
		describeBlocked: "reason" in target ? target.reason : null,
		templates: { kanban: KANBAN_SPEC },
	};
};
