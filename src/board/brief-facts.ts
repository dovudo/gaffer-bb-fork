import { askedOf, factsOf, type Gathered } from "../briefer/index.js";
import { readContract } from "../contract/index.js";
import { StageName } from "../flow/index.js";
import { ThreadsMode } from "../settings/index.js";
import { lastStopReason } from "../ui/timeline.js";
import { detailOf } from "./detail.js";
import { engineTaskOf, stageOf } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

const SOURCE_TIMEOUT_MS = 30_000;

// Since when the task is in its stage: its open stage visit (ADR 0061).
const waitingSince = (
	ports: BoardPorts,
	taskId: string,
	projectId: string,
	now: number,
) =>
	ports.store
		.listStageVisits({ since: now, projectId })
		.find((visit) => visit.taskId === taskId && visit.leftAt === null)
		?.enteredAt ?? null;

// What the briefer is told about a task waiting under Needs you, and where it runs (ADR 0069): the task's detail
// as the panel shows it, its contract and owner questions, and the worker thread's last message.
export const gatherBrief = async (
	ports: BoardPorts,
	taskId: string,
): Promise<Gathered | { error: string }> => {
	const { store } = ports;
	const task = store.getTaskById(taskId);
	const core = await engineTaskOf(ports, taskId).catch(() => undefined);
	const project = task && store.getProject(task.projectId);

	if (!task || !core || !project) {
		return { error: "the task has no engine state" };
	}

	if (!project.bbProjectId) {
		return { error: `project ${project.prefix} is not linked to a bb project` };
	}

	const settings = store.settingsConfigured(project.id)
		? store.getSettings(project.id)
		: null;
	// A goal in plan review has no worktree, and a project that takes its repository from the linked bb
	// project has no repoPath: the briefer then reads that source, as the planner does.
	const directory =
		core.data.worktreePath ??
		settings?.repoPath ??
		(await ports
			.sourcePath(project.bbProjectId, AbortSignal.timeout(SOURCE_TIMEOUT_MS))
			.catch(() => null));

	if (!directory) {
		return {
			error:
				"the task has no worktree, and the project has no repository path or linked bb source to read",
		};
	}

	const detail = await detailOf(ports, task);
	const contract = readContract(store, taskId);
	const parked = stageOf(core) === StageName.NeedsHuman;
	const workerThreadId = core.data.threadId ?? null;
	const now = ports.now?.() ?? Date.now();
	const workerTail = workerThreadId
		? await ports.threads.output(workerThreadId).catch(() => null)
		: null;

	return {
		facts: factsOf({
			key: task.key,
			title: task.title,
			description: task.description,
			goal: contract?.goal ?? null,
			criteria: (contract?.criteria ?? []).map((item) => ({
				id: item.id,
				text: item.text,
				status: item.status,
				evidence: item.evidence,
			})),
			stage: detail.stage,
			stageTitle: detail.stageTitle,
			parked,
			reason: parked
				? (core.data.reason ?? lastStopReason(detail.history))
				: null,
			actions: detail.actions,
			comments: detail.comments,
			questions: askedOf(store.listOwnerQuestions(taskId)),
			waitingSince: waitingSince(ports, taskId, project.id, now),
			now,
			directory,
			branch: core.data.branch ?? null,
			workerThreadId,
			workerTail,
			// The owner's enabled rules this task may be decided by (ADR 0077).
			rules: store
				.rulesFor(project.id)
				.map((rule) => ({ id: rule.id, text: rule.text })),
		}),
		place: {
			bbProjectId: project.bbProjectId,
			directory,
			machineId: settings?.machineId ?? null,
			hidden: (settings?.threads ?? ThreadsMode.Tidy) === ThreadsMode.Tidy,
		},
	};
};
