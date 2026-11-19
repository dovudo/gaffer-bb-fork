import { BriefState, type TaskBrief } from "../store/index.js";
import { NUDGE } from "./prompt.js";
import type { BrieferDeps } from "./start.js";
import { BRIEF_TIMEOUT_MS } from "./types.js";

// A thread that just started or was just nudged may read idle for a moment.
export const GRACE_MS = 60_000;

// The pass then stops and archives the given-up brief's thread (archiveFinished).
const giveUp = async (deps: BrieferDeps, row: TaskBrief, error: string) => {
	deps.store.failBrief(row.taskId, row.counter, error);
};

// One running brief: past its time it is given up and its thread stopped; a thread that ended or went idle
// without handing over a brief is nudged once, then given up. A failed read is tried again on the next pass.
export const watchOne = async (deps: BrieferDeps, row: TaskBrief) => {
	const now = deps.now();
	const started = row.startedAt ?? now;

	if (row.state !== BriefState.Running) {
		return;
	}

	if (now - started > BRIEF_TIMEOUT_MS) {
		await giveUp(
			deps,
			row,
			`no brief within ${BRIEF_TIMEOUT_MS / 60_000} minutes`,
		);

		return;
	}

	const info = row.threadId
		? await deps.threads.get(row.threadId).catch(() => null)
		: null;

	if (!row.threadId || !info) {
		return;
	}

	if (info.deleted || info.status === "error") {
		await giveUp(
			deps,
			row,
			`the briefer thread ended as ${info.deleted ? "deleted" : "error"}`,
		);

		return;
	}

	if (info.status !== "idle" || now - started < GRACE_MS) {
		return;
	}

	if (row.nudgedAt === null) {
		await deps.threads.send(row.threadId, NUDGE).catch(() => {});
		deps.store.nudgeBrief(row.threadId, now);
	} else if (now - row.nudgedAt > GRACE_MS) {
		await giveUp(deps, row, "the briefer ended its turn without a brief");
	}
};
