import { pinResolver } from "../engine/index.js";
import type { Pinned } from "../versions/index.js";
import { layoutOf } from "./layout.js";
import type { BoardLayout } from "./schema-layout.js";
import type { BoardPorts } from "./types.js";

// The project's latest stored flow version, or KANBAN_SPEC when it has none, read through the engine's
// resolver or pinnedSpecs(store) as create.ts does (ADR 0022).
export const activeSpec = (ports: BoardPorts, projectId: string): Pinned =>
	pinResolver(ports.store, ports.engine()).ofVersion(
		ports.store.latestFlowVersion(projectId)?.id ?? null,
	);

// The `layout` RPC: layoutOf the active spec; an unreadable one throws `Gaffer: <reason>`.
export const layoutFor = (
	ports: BoardPorts,
	trackerId: string,
): BoardLayout => {
	const active = activeSpec(ports, trackerId);

	if (!active.ok) {
		throw new Error(`Gaffer: ${active.reason}`);
	}

	return layoutOf(active.spec);
};
