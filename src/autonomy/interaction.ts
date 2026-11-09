import { coreTaskOf, type Engine } from "../engine/index.js";
import { Autonomy } from "../settings/index.js";
import { rolesUnder } from "../spec/index.js";
import { REFERENCE_PRESET, type Store } from "../store/index.js";
import { askPerson, isBuilderOf, QUEUED } from "./ask.js";

export type Escalation = {
	store: Pick<Store, "getThread" | "getSettings" | "getTaskById">;
	engine: () => Engine | null;
	warn: (message: string) => void;
};

// Settings that cannot be read leave the safety net on: a thread that waits is worth a person either way.
const autonomyOff = (store: Escalation["store"], projectId: string) => {
	try {
		return store.getSettings(projectId).autonomy === Autonomy.Off;
	} catch {
		return false;
	}
};

export const waitingReason = (text: string | null) =>
	text
		? `The agent is waiting for an answer in the thread: ${text}`
		: "The agent is waiting for an answer in the thread";

// The safety net for a "silent" question (ADR 0045): a builder thread of a task in a builder stage waits for an
// answer in a pending interaction. The task goes to needs_human through the flow's `ask` action with the
// question as the reason, so it shows up under "Needs you". Nothing is answered for the person. Reference
// threads, helpers (reviewer, investigator), other stages and projects with autonomy off are left alone.
// Returns whether the task was moved.
export const escalateWaiting = async (
	deps: Escalation,
	threadId: string,
	text: string | null,
): Promise<boolean> => {
	const engine = deps.engine();
	const link = deps.store.getThread(threadId);
	const task = link && deps.store.getTaskById(link.taskId);

	if (!engine || !link || !task || link.presetName === REFERENCE_PRESET) {
		return false;
	}

	if (autonomyOff(deps.store, task.projectId)) {
		return false;
	}

	const core = await coreTaskOf(engine, task.id);

	// The stage is a builder's by the task's own pin, not by its name: ops calls it `working`.
	if (
		!core ||
		!rolesUnder(engine.versions.pinned.ofTask(core), core.stageName).builder ||
		!(await isBuilderOf(engine, task, threadId))
	) {
		return false;
	}

	const reason = waitingReason(text);
	const asked = await askPerson(engine, task, reason, {
		comment: `Agent question (waiting for an answer in thread ${threadId}): ${text ?? "see the thread"}`,
		authorName: threadId,
		threadId,
	});

	// A refusal because the stage moved on or the question is already queued is not worth a warning.
	const benign = (reason: string) =>
		reason.includes("is not allowed in") || reason.includes(QUEUED);

	if (!asked.ok && !benign(asked.reason)) {
		deps.warn(`pending interaction of ${threadId}: ${asked.reason}`);
	}

	return asked.ok;
};
