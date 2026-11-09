import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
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
		`## Критерии приёмки\n${task.acceptance.map((line) => `- ${line}`).join("\n")}`,
		`Часть цели ${epicKey}. Тип работы: ${task.flow}.`,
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

			if (!existed) {
				const keys = task.dependsOn.map((dep) => {
					const depId = created[dep];
					const depTask = depId && ports.store.getTaskById(depId);

					return depTask ? depTask.key : dep;
				});

				ports.comment(
					id,
					`Создано из плана цели ${epic.key} (${task.ref}). ${keys.length > 0 ? `Ждёт: ${keys.join(", ")}.` : "Без зависимостей."}`,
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
			const note = `**План утверждён:** создано задач ${tasks.length}. ${params.start ? "Задачи без незавершённых зависимостей запускаются сами, остальные стартуют, когда зависимости выполнены." : "Запускайте задачи сами; задача с незавершёнными зависимостями не запустится."}`;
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
