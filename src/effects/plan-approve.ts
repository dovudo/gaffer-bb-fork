import type { Effect } from "gaffer";
import { addContract, draftFromPlanTask } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { nameGoalBranch } from "../goals/index.js";
import {
	AUTHOR,
	inOrder,
	PlanStatus,
	type PlanTask,
	readRecord,
	updateRecord,
} from "../plan/index.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { needsHuman } from "./shared.js";
import type { ApprovePlanParams } from "./types.js";

export const childDescription = (task: PlanTask, epicKey: string) =>
	[
		task.description.trim(),
		`## Acceptance criteria\n${task.acceptance.map((line) => `- ${line}`).join("\n")}`,
		`Part of goal ${epicKey}. Work type: ${task.flow}.`,
	].join("\n\n");

type Created = Record<string, string>;

const createChildren = (
	ports: Ports,
	run: Run,
	tasks: readonly PlanTask[],
	epic: { id: string; key: string; projectId: string },
) =>
	run.step("plan: create tasks", async (): Promise<Created> => {
		const created: Created = {};

		for (const task of inOrder(tasks)) {
			const existed = ports.store.planChildId(epic.id, task.ref);
			const id = ports.store.createPlanChild(epic.id, task.ref, {
				projectId: epic.projectId,
				title: task.title,
				description: childDescription(task, epic.key),
				parentTaskId: epic.id,
			});

			created[task.ref] = id;
			ports.store.setTaskTouches(
				id,
				Array.isArray(task.touches) ? task.touches : null,
			);

			// Also on a replay: a task made before a crash gets its contract, one that has it is left alone.
			addContract(ports.store, id, draftFromPlanTask(task));

			if (!existed) {
				const keys = task.dependsOn.map((dep) => {
					const depId = created[dep];
					const depTask = depId && ports.store.getTaskById(depId);

					return depTask ? depTask.key : dep;
				});

				ports.comment(
					id,
					`Created from the plan of goal ${epic.key} (${task.ref}). ${keys.length > 0 ? `Waiting for: ${keys.join(", ")}.` : "No dependencies."}`,
					AUTHOR,
				);
			}
		}

		return created;
	});

// Plan → tasks: the children under the epic, the dependencies as edges, and (with `start`) the mark that
// starts each task by itself once its dependencies are done. Safe to replay: a plan item that already has a
// task is reused, edges and marks are idempotent.
export const approvePlanEffect = (
	ports: Ports,
	params: ApprovePlanParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { taskId } = run.task.data;
		const record = readRecord(ports.store, taskId);
		const epic = ports.store.getTaskById(taskId);

		if (!record?.draft || !epic) {
			return needsHuman("approvePlan: there is no plan to approve");
		}

		const { tasks } = record.draft;

		// First, so the person can no longer edit the plan while its tasks are being made.
		await run.step("plan: lock", async () => {
			updateRecord(ports.store, taskId, (current) => ({
				...current,
				status: PlanStatus.Approved,
				start: params.start,
			}));

			return true;
		});

		const created = await createChildren(ports, run, tasks, epic);

		// The goal's branch is named once its plan is approved (ADR 0075); the first task makes it in git.
		await run.step("plan: goal branch", async () => {
			const settings = (() => {
				try {
					return ports.settings(taskId);
				} catch {
					return null;
				}
			})();
			const at = ports.now ? ports.now() : Date.now();
			const branch =
				settings && nameGoalBranch(ports.store, epic, settings, at);

			if (branch) {
				ports.comment(
					taskId,
					`The goal's tasks start from and merge into its own branch ${branch} (made from ${settings.base} by the first task).`,
				);
			}

			return branch ?? null;
		});

		await run.step("plan: link", async () => {
			for (const task of tasks) {
				const blocked = created[task.ref];

				for (const dep of task.dependsOn) {
					const blocker = created[dep];

					if (blocker && blocked) {
						ports.store.addEdge(blocker, blocked);
					}
				}

				if (blocked) {
					ports.store.setAutostart(blocked, params.start);
				}
			}

			return true;
		});

		await run.step("plan: approved", async () => {
			// A preempting second click runs this effect again; the note is written once.
			const note = `**Plan approved:** ${tasks.length} task(s) created. ${params.start ? "Tasks without unfinished dependencies start on their own; the rest start once their dependencies are done." : "Start the tasks yourself; a task with unfinished dependencies will not start."}`;
			const written = ports.store
				.listComments(taskId)
				.some((line) => line.body === note);

			if (!written) {
				ports.comment(taskId, note, AUTHOR);
			}

			return true;
		});

		return {
			data: (latest) => ({ ...latest, reason: null }),
			goto: params.next,
		};
	},
});
