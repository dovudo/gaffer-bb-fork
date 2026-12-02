import type { Task as CoreTask } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { type Sign, StuckKind, type WatchdogDeps } from "./types.js";

const plain = (kind: StuckKind): Sign => ({
	kind,
	threadId: null,
	status: null,
	eventAt: null,
});

// What the task's stage has to show for itself: a running effect, else the builder thread of a builder stage,
// else nothing. Null for a builder thread that waits on an interaction: ADR 0045 hands that one to a person.
// A thread bb cannot read is not taken for gone (that would complete the stage): it counts as no sign at all.
export const signOf = async (
	threads: WatchdogDeps["threads"],
	core: CoreTask<BoardData>,
	builder: boolean,
): Promise<Sign | null> => {
	if (core.effectName) {
		return plain(StuckKind.Effect);
	}

	const threadId = core.data.threadId;

	if (!builder || !threadId) {
		return plain(StuckKind.Idle);
	}

	const info = await threads.get(threadId).catch(() => null);

	if (!info) {
		return plain(StuckKind.Idle);
	}

	if (info.deleted || info.status === "error") {
		return {
			kind: StuckKind.Ended,
			threadId,
			status: info.status,
			eventAt: await threads.lastEventAt(threadId).catch(() => null),
		};
	}

	if (await threads.waiting(threadId)) {
		return null;
	}

	return {
		kind: StuckKind.Silent,
		threadId,
		status: info.status,
		eventAt: await threads.lastEventAt(threadId),
	};
};
