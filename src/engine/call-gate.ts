import { stageOf } from "../versions/index.js";
import { notAllowedReason, snapshotOf } from "./call-snapshot.js";
import type { Engine } from "./types.js";
import type { Gate } from "./types-state.js";

// `taskId` is the store task id (callUnlocked's); step 0 looks up flowMigrationOf(taskId) with it.
// In order: (0) a pending flow migration is reconciled, else the call waits for migrateFlow;
// (1) a registered, non-internal name, else `not allowed here`;
// (2) a readable pin (pinned.ofTask), else its Pinned.reason (an invalid version or a malformed pin);
// (3) a caller-given counter equal to the snapshot's, else `rejected (stale)`;
// (4) the name among the pinned stage's actions, else `not allowed in <stage>`.
// Steps 0-3 are snapshotOf (call-snapshot.ts). Lock-free: the caller holds the project key. The core task
// is read after step 0, so steps 1-4 and the returned `task` always use the snapshot after any
// reconciliation. After a resolved displace that is whichever the core returns: still in the removed stage
// while displace runs (step 4 answers `not allowed in <removed stage>`), or in needs_human once it finished.
export const gateOf = async (
	engine: Engine,
	taskId: string,
	coreTaskId: string,
	effect: string,
	expectedCounter?: number,
): Promise<Gate> => {
	const gate = await snapshotOf(
		engine,
		taskId,
		coreTaskId,
		effect,
		expectedCounter,
	);

	if (!gate.ok) {
		return gate;
	}

	return stageOf(gate.pinned.spec, gate.task.stageName)?.actions.includes(
		effect,
	)
		? gate
		: {
				ok: false,
				reason: notAllowedReason(effect, gate.task.stageName),
			};
};
