import type { Engine } from "../engine/index.js";
import type { ApplyMode } from "../versions/index.js";
import {
	applyFlowHandler,
	flowVersionsHandler,
	migrateFlowHandler,
} from "./flow.js";

// The flowContract handlers; registerRpc spreads them into its one bb.rpc.register call.
export const flowHandlers = (engineOf: () => Engine | null) => ({
	flowVersions: (input: { projectId: string }) =>
		flowVersionsHandler(engineOf(), input.projectId),
	applyFlow: (input: { projectId: string; spec: unknown; mode: ApplyMode }) =>
		applyFlowHandler(engineOf(), input),
	migrateFlow: (input: { projectId: string }) =>
		migrateFlowHandler(engineOf(), input.projectId),
});
