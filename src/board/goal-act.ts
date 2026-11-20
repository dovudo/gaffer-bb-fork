import { finishGoal } from "../engine/index.js";
import type { Git } from "../git/index.js";
import { readGoal, savePrStatus } from "../goals/index.js";
import { markPrReady, mergePr, viewStatus } from "../pr/index.js";
import type { Task } from "../store/index.js";
import type { BoardPorts } from "./types.js";

export type ActResult = { ok: boolean; message: string | null };

const TIMEOUT_MS = 60_000;

// The goal's pull request as GitHub has it now; the status is kept for the card.
export const freshStatus = async (ports: BoardPorts, git: Git, goal: Task) => {
	const record = readGoal(ports.store, goal.id);
	const cwd = record?.state.repoPath;

	if (!record?.state.pr || !cwd) {
		return { error: "У цели ещё нет PR." };
	}

	const status = await viewStatus(
		git,
		cwd,
		String(record.state.pr.number),
		AbortSignal.timeout(TIMEOUT_MS),
	);

	if (status === null) {
		return { error: `PR #${record.state.pr.number} не найден на GitHub.` };
	}

	if ("error" in status) {
		return status;
	}

	savePrStatus(
		ports.store,
		goal.id,
		status,
		ports.now ? ports.now() : Date.now(),
	);

	return { status, cwd };
};

// «Слить сейчас»: takes the pull request out of draft when needed, merges it with the project's method, and
// closes the goal at once when GitHub reports it merged (the watch would do it on its next check otherwise).
export const mergeGoalPr = async (
	ports: BoardPorts,
	git: Git,
	goal: Task,
): Promise<ActResult> => {
	const fresh = await freshStatus(ports, git, goal);

	if ("error" in fresh) {
		return { ok: false, message: fresh.error };
	}

	const { status, cwd } = fresh;

	if (status.state !== "OPEN") {
		return {
			ok: false,
			message: `PR #${status.number} уже ${status.state === "MERGED" ? "слит" : "закрыт"}.`,
		};
	}

	const signal = AbortSignal.timeout(TIMEOUT_MS);
	const settings = ports.store.getSettings(goal.projectId);
	const ready = status.draft
		? await markPrReady(git, cwd, status.number, signal)
		: { ok: true as const };

	if ("error" in ready) {
		return { ok: false, message: ready.error };
	}

	const merged = await mergePr(
		git,
		cwd,
		status.number,
		settings.prMergeMethod,
		signal,
	);

	if ("error" in merged) {
		return { ok: false, message: merged.error };
	}

	const after = await freshStatus(ports, git, goal);
	const engine = ports.engine();

	if (!("error" in after) && after.status.state === "MERGED" && engine) {
		await finishGoal(engine, goal.id, after.status, git);

		return {
			ok: true,
			message: `PR #${status.number} слит в ${settings.base}; цель закрыта.`,
		};
	}

	return {
		ok: true,
		message: `GitHub принял слияние PR #${status.number}; цель закроется, когда он сольётся.`,
	};
};

// «Перевести в ready»: the owner merges on GitHub; the watch notices it.
export const readyGoalPr = async (
	ports: BoardPorts,
	git: Git,
	goal: Task,
): Promise<ActResult> => {
	const fresh = await freshStatus(ports, git, goal);

	if ("error" in fresh) {
		return { ok: false, message: fresh.error };
	}

	if (!fresh.status.draft) {
		return { ok: true, message: `PR #${fresh.status.number} уже не черновик.` };
	}

	const ready = await markPrReady(
		git,
		fresh.cwd,
		fresh.status.number,
		AbortSignal.timeout(TIMEOUT_MS),
	);

	if ("error" in ready) {
		return { ok: false, message: ready.error };
	}

	await freshStatus(ports, git, goal);

	return {
		ok: true,
		message: `PR #${fresh.status.number} готов к слиянию на GitHub.`,
	};
};
