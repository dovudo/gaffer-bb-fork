import { KANBAN_SPEC } from "../spec/index.js";
import type { FlowVersion } from "../store/index.js";
import { pinOf } from "./pin-of.js";
import { readVersion } from "./read-version.js";
import type { Pin, Pinned, PinnedSpecs, VersionStore } from "./types.js";

const BUILT_IN: Pinned = {
	ok: true,
	pin: null,
	version: null,
	spec: KANBAN_SPEC,
};

export const pinnedSpecs = (store: VersionStore): PinnedSpecs => {
	const cache = new Map<number, Pinned>();
	const ofRow = (row: FlowVersion) => {
		const read = cache.get(row.id) ?? readVersion(row);
		cache.set(row.id, read);

		return read;
	};
	const ofVersion = (pin: Pin): Pinned => {
		if (pin === null) {
			return BUILT_IN;
		}

		const row = cache.has(pin) ? undefined : store.getFlowVersion(pin);
		const read = row ? ofRow(row) : cache.get(pin);

		return (
			read ?? { ok: false, reason: `flow version id ${pin} does not exist` }
		);
	};

	return {
		ofVersion,
		ofTask: (task) => {
			const read = pinOf(task);

			return read.ok ? ofVersion(read.pin) : read;
		},
		all: () => [BUILT_IN, ...store.allFlowVersions().map(ofRow)],
	};
};
