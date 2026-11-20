import { ensureCoreTask } from "../engine/index.js";
import {
	createFixTask,
	prProblem,
	publishGoal,
	readGoal,
	readPrStatus,
	setGoalBranch,
	updateGoal,
} from "../goals/index.js";
import type { Task } from "../store/index.js";
import { GoalPrAct } from "./contract-goal.js";
import {
	type ActResult,
	freshStatus,
	mergeGoalPr,
	readyGoalPr,
} from "./goal-act.js";
import type { BoardPorts } from "./types.js";

const PUBLISH_TIMEOUT_MS = 120_000;

const now = (ports: BoardPorts) => (ports.now ? ports.now() : Date.now());

// «Создать задачу-починку»: a task in the goal that names the failed checks or the conflict; it starts by itself.
const fixGoalPr = async (ports: BoardPorts, goal: Task): Promise<ActResult> => {
	const git = ports.gitFor ? ports.gitFor(goal.projectId) : ports.git;
	const fresh = await freshStatus(ports, git, goal);
	const status =
		"error" in fresh ? readPrStatus(ports.store, goal.id) : fresh.status;
	const record = readGoal(ports.store, goal.id);
	const base = ports.store.getSettings(goal.projectId).base;
	const problem = status && prProblem(status, base);

	if (!status || !record || !problem) {
		return {
			ok: false,
			message: "У PR нет красных проверок и конфликтов: чинить нечего.",
		};
	}

	const task = createFixTask(
		ports.store,
		goal,
		status,
		problem,
		record.branch,
		base,
	);
	const engine = ports.engine();

	if (engine) {
		await ensureCoreTask(engine, task.id).catch((error: unknown) =>
			ports.warn(`fix ${task.key}: ${String(error)}`),
		);
	}

	return {
		ok: true,
		message: `Создана задача ${task.key}; она начнётся сама и обновит PR, когда сольётся в ветку цели.`,
	};
};

// «Повторить»: the failure is forgotten and the branch and its pull request are published again now.
const retryGoal = async (ports: BoardPorts, goal: Task): Promise<ActResult> => {
	updateGoal(
		ports.store,
		goal.id,
		(state) => ({ ...state, failedPrint: null, note: null }),
		now(ports),
	);

	const git = ports.gitFor ? ports.gitFor(goal.projectId) : ports.git;
	const done = await publishGoal(
		{ store: ports.store, git, now: () => now(ports) },
		goal.id,
		AbortSignal.timeout(PUBLISH_TIMEOUT_MS),
	);

	return "error" in done
		? { ok: false, message: done.error }
		: { ok: true, message: "Ветка цели и PR обновлены." };
};

const goalOf = (ports: BoardPorts, key: string): Task | string => {
	const task = ports.store.getTaskByKey(key);

	return task && readGoal(ports.store, task.id)
		? task
		: `У ${key} нет ветки цели.`;
};

// The goal's branch and its pull request from the goal's panel (ADR 0075).
export const goalHandlers = (ports: BoardPorts) => ({
	goalBranchSet: async (input: {
		key: string;
		branch: string;
	}): Promise<ActResult> => {
		const refused = setGoalBranch(
			ports.store,
			input.key,
			input.branch,
			now(ports),
		);

		ports.changed();

		return refused
			? { ok: false, message: refused }
			: { ok: true, message: `Задачи цели сливаются в ${input.branch}.` };
	},
	goalPrAct: async (input: {
		key: string;
		act: GoalPrAct;
	}): Promise<ActResult> => {
		const goal = goalOf(ports, input.key);

		if (typeof goal === "string") {
			return { ok: false, message: goal };
		}

		const git = ports.gitFor ? ports.gitFor(goal.projectId) : ports.git;
		const work = {
			[GoalPrAct.Merge]: () => mergeGoalPr(ports, git, goal),
			[GoalPrAct.Ready]: () => readyGoalPr(ports, git, goal),
			[GoalPrAct.Fix]: () => fixGoalPr(ports, goal),
			[GoalPrAct.Retry]: () => retryGoal(ports, goal),
		}[input.act];
		const done = await work().catch((error: unknown) => ({
			ok: false,
			message: String(error),
		}));

		ports.changed();

		return done;
	},
});
