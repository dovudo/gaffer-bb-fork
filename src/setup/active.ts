import { pinResolver } from "../engine/index.js";
import type { Pinned } from "../versions/index.js";
import type { SetupPorts } from "./types.js";

// The project's latest stored version, or KANBAN_SPEC when it has none, read through pinResolver
// as the board's activeSpec does (ADR 0026). Its ok:false carries no version number: callers read
// that from store.latestFlowVersion.
export const activeOf = (ports: SetupPorts, trackerId: string): Pinned =>
	pinResolver(ports.store, ports.engine()).ofVersion(
		ports.store.latestFlowVersion(trackerId)?.id ?? null,
	);

// `version N` for a stored version, else `built-in kanban`.
export const baseOf = (version: number | null): string =>
	version === null ? "built-in kanban" : `version ${version}`;
