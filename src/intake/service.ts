import { isGone } from "../project-health/index.js";
import { approveSession } from "./approve.js";
import type { IntakeDeps } from "./deps.js";
import { cleanup, fail, messageOf, stopThread } from "./finish.js";
import { sessionOf } from "./session.js";
import { runStart } from "./start.js";
import { IntakeStatus, type Session } from "./types.js";
import { viewOf } from "./view.js";

const MAX_TEXT = 50_000;
const LIVE = [IntakeStatus.Interviewing, IntakeStatus.Proposed];

const refuse = (message: string) => new Error(`Gaffer: ${message}`);

// A project whose linked bb project is gone cannot host an interview: say so now and with the way out,
// instead of creating a session that can only fail ("HTTP 404: Project not found").
const refuseGoneProject = async (
	deps: Pick<IntakeDeps, "sourcePath">,
	project: { prefix: string; bbProjectId: string | null },
) => {
	if (!project.bbProjectId) {
		return;
	}

	try {
		await deps.sourcePath(project.bbProjectId, AbortSignal.timeout(10_000));
	} catch (error) {
		if (isGone(error)) {
			throw refuse(
				`the bb project linked to ${project.prefix} (${project.bbProjectId}) no longer exists in bb. Pick another project, or link ${project.prefix} to an existing one: bb gaffer-bb project link --project ${project.prefix} --bb-project <id>`,
			);
		}
	}
};

// The New task window's interview (ADR 0051): sessions that live outside any task, each with its own model thread.
export const intakeService = (deps: IntakeDeps) => {
	const live = new Set<Promise<void>>();
	const starting = new Set<string>();
	const approving = new Set<string>();

	const load = (id: string): Session => {
		const row = deps.store.getIntakeSession(id);

		if (!row) {
			throw refuse(`interview ${id} not found`);
		}

		return sessionOf(row);
	};

	// Reads a session for a write that needs it in one of `states` and a running thread.
	const need = (id: string, states: readonly IntakeStatus[]) => {
		const session = load(id);

		if (!states.includes(session.status)) {
			throw refuse(`this interview is ${session.status}`);
		}

		return session;
	};

	const threadOf = (session: Session): string => {
		if (!session.threadId) {
			throw refuse("the interviewer has not started yet");
		}

		return session.threadId;
	};

	// The thread's status; a deleted thread ends the interview. A read that fails says nothing.
	const statusOf = async (session: Session): Promise<string | null> => {
		if (!session.threadId || !LIVE.includes(session.status)) {
			return null;
		}

		try {
			const info = await deps.threads.get(session.threadId);

			if (info.deleted) {
				await fail(deps, session.id, "the interview thread was deleted");

				return "deleted";
			}

			return info.status;
		} catch {
			return null;
		}
	};

	return {
		// Creates the session and starts its thread in the background; the window polls `state`.
		start: async (input: {
			tracker: string;
			text: string;
			preset?: string | undefined;
		}) => {
			const text = input.text.trim();

			if (text === "" || text.length > MAX_TEXT) {
				throw refuse(`describe the task in 1 to ${MAX_TEXT} characters`);
			}

			const project = deps.store.getProject(input.tracker);

			if (!project) {
				throw refuse(`project ${input.tracker} not found`);
			}

			deps.store.assertNotArchived(project.id);
			await refuseGoneProject(deps, project);

			if (input.preset !== undefined && !deps.store.getPreset(input.preset)) {
				throw refuse(
					`preset ${input.preset} does not exist; pick another model or the project's default`,
				);
			}

			const id = `int_${deps.newId()}`;

			deps.store.createIntakeSession({
				id,
				projectId: input.tracker,
				status: IntakeStatus.Interviewing,
				text,
				presetOverride: input.preset,
			});
			starting.add(id);

			const work: Promise<void> = runStart(deps, id)
				.catch((error: unknown) =>
					deps.warn(`intake ${id}: ${messageOf(error)}`),
				)
				.finally(() => {
					starting.delete(id);
					live.delete(work);
				});

			live.add(work);
			deps.changed();

			return { id };
		},
		state: async (id: string) => {
			const session = load(id);
			const status = await statusOf(session);

			return viewOf(status === "deleted" ? load(id) : session, status);
		},
		// The person's answer, typed or an option click, goes to the thread as a normal message.
		answer: async (id: string, text: string) => {
			const session = need(id, [IntakeStatus.Interviewing]);
			const body = text.trim();

			if (body === "") {
				throw refuse("the answer is empty");
			}

			await deps.threads.send(threadOf(session), body);
			deps.store.patchIntakeSession(id, { pending: null }, [
				IntakeStatus.Interviewing,
			]);
			deps.changed();
		},
		// "Ask more": back to the interview with the person's comment; the last brief stays until a new one arrives.
		revise: async (id: string, comment: string) => {
			const session = need(id, [IntakeStatus.Proposed]);
			const body = comment.trim();

			if (body === "") {
				throw refuse("write what should change");
			}

			const threadId = threadOf(session);

			if (
				!deps.store.patchIntakeSession(
					id,
					{ status: IntakeStatus.Interviewing },
					[IntakeStatus.Proposed],
				)
			) {
				throw refuse("this interview changed meanwhile");
			}

			try {
				await deps.threads.send(
					threadId,
					`The person reviewed the brief and asks for changes:\n\n${body}\n\nChange only what they asked, then call the propose tool again. Ask a question first only if you cannot do it without one.`,
				);
			} catch (error) {
				deps.store.patchIntakeSession(id, { status: IntakeStatus.Proposed }, [
					IntakeStatus.Interviewing,
				]);

				throw error;
			}

			deps.changed();
		},
		// `acceptRunbook`: append the brief's runbook to the project's (ADR 0055).
		approve: (
			id: string,
			brief: unknown,
			acceptRunbook = false,
			tracker?: string,
		) => approveSession(deps, id, brief, approving, acceptRunbook, tracker),
		// Ends the interview: stops and deletes the thread, deletes the clone. A task already created stays.
		discard: async (id: string) => {
			const session = load(id);

			if (session.status === IntakeStatus.Discarded) {
				return;
			}

			if (session.status === IntakeStatus.Approved) {
				throw refuse("this brief is already approved");
			}

			deps.store.patchIntakeSession(
				id,
				{ status: IntakeStatus.Discarded, pending: null },
				[IntakeStatus.Interviewing, IntakeStatus.Proposed, IntakeStatus.Failed],
			);

			if (session.threadId) {
				await stopThread(deps, session.threadId);
				await deps.removeThread(session.threadId).catch((error: unknown) => {
					deps.warn(`intake ${id}: thread not deleted: ${messageOf(error)}`);
				});
			}

			await cleanup(deps, session);
			deps.changed();
		},
		// After a restart: a session whose start died with the process fails, one whose thread is gone fails,
		// and a clone left behind by an ended session is removed.
		sweep: async () => {
			for (const row of deps.store.listIntakeSessions()) {
				const session = sessionOf(row);

				if (!LIVE.includes(session.status)) {
					await cleanup(deps, session);
				} else if (session.threadId === null && !starting.has(session.id)) {
					await fail(
						deps,
						session.id,
						"the plugin restarted while the interview was starting",
					);
				} else {
					await statusOf(session);
				}
			}
		},
		// Resolves when every background start has finished (tests, shutdown).
		idle: async () => {
			await Promise.all([...live]);
		},
	};
};

export type IntakeService = ReturnType<typeof intakeService>;
