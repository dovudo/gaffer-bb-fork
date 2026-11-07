import type { FlowVersion } from "../store/index.js";
import { readVersion, storedJson } from "./read-version.js";
import type { VersionEntry } from "./types-entry.js";

// The row as a VersionEntry; shared by the flowVersions RPC and `flow history --json`.
export const versionEntry = (row: FlowVersion): VersionEntry => {
	const read = readVersion(row);

	return {
		id: row.id,
		version: row.version,
		spec: storedJson(row),
		issue: read.ok ? null : read.reason,
		createdAt: row.createdAt,
	};
};
