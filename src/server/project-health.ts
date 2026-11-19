import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { runsHermesFlow } from "../hermes/index.js";
import { projectHealth } from "../project-health/index.js";
import type { Store } from "../store/index.js";
import { sourceHostsOf } from "./source-path.js";

// Project health over the live bb SDK; unreadable settings read as this machine (ADR 0058).
export const healthOf = (bb: BbPluginApi, store: Store) =>
	projectHealth({
		sourceHosts: sourceHostsOf(bb),
		machineOf: (projectId) => {
			try {
				return store.getSettings(projectId).machineId;
			} catch {
				return null;
			}
		},
		hermes: (projectId) => runsHermesFlow(store, projectId),
		now: Date.now,
	});
