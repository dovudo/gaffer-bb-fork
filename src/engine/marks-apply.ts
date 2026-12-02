import type { Applies } from "../precheck/index.js";
import { KANBAN_SPEC, marksApplyIn } from "../spec/index.js";
import type { Store } from "../store/index.js";
import { readVersion } from "../versions/index.js";

// Every mark counts when the pin cannot be read: the check never passes a task for want of its flow.
const ALL: Applies = { ai: true, evaluator: true };

// The marks a task's pinned flow can earn (ADR 0083); a null pin is the built-in kanban spec. The effects get it
// as a port, so they need not read flow versions themselves.
export const marksApplyOf =
	(store: Pick<Store, "getFlowVersion">) =>
	(pin: number | null | undefined): Applies => {
		if (pin === null || pin === undefined) {
			return marksApplyIn(KANBAN_SPEC);
		}

		const row = store.getFlowVersion(pin);
		const read = row ? readVersion(row) : undefined;

		return read?.ok ? marksApplyIn(read.spec) : ALL;
	};
