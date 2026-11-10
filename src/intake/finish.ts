import type { IntakeDeps } from "./deps.js";
import { sessionOf } from "./session.js";
import { IntakeStatus, type Session } from "./types.js";
import { removeWorkspace } from "./workspace.js";

const LIVE = [IntakeStatus.Interviewing, IntakeStatus.Proposed];

export const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// Deletes the session's clone. A failure (the machine is away) is kept for the sweep to try again.
export const cleanup = async (deps: IntakeDeps, session: Session) => {
	if (!session.workspace) {
		return;
	}

	try {
		await removeWorkspace(
			deps.gitFor(session.projectId),
			session.workspace,
			new AbortController().signal,
		);
		deps.store.patchIntakeSession(session.id, { workspace: null });
	} catch (error) {
		deps.warn(`intake ${session.id}: clone not removed: ${messageOf(error)}`);
	}
};

// Ends a live session as failed, once: a session that was already over keeps its status.
export const fail = async (deps: IntakeDeps, id: string, error: string) => {
	const lost = !deps.store.patchIntakeSession(
		id,
		{ status: IntakeStatus.Failed, error, pending: null },
		LIVE,
	);
	const row = deps.store.getIntakeSession(id);

	if (lost || !row) {
		return;
	}

	await cleanup(deps, sessionOf(row));
	deps.changed();
};

export const stopThread = async (deps: IntakeDeps, threadId: string) => {
	await deps.threads.stop(threadId).catch((error: unknown) => {
		deps.warn(`intake: thread ${threadId} not stopped: ${messageOf(error)}`);
	});
};
