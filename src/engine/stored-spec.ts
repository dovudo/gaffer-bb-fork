import type { StoredSpec } from "../versions/index.js";
import type { Engine } from "./types.js";

// A stored version as a migration target: readable and never the built-in.
export const storedSpecOf = (
	engine: Engine,
	flowVersionId: number,
): StoredSpec | { ok: false; reason: string } => {
	const read = engine.versions.pinned.ofVersion(flowVersionId);

	if (!read.ok) {
		return read;
	}

	return read.pin === null || read.version === null
		? { ok: false, reason: `flow version id ${flowVersionId} is not stored` }
		: { ...read, pin: read.pin, version: read.version };
};
