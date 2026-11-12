import { pinResolver, shownFailure, taskPinned } from "../engine/index.js";
import { Stage } from "../store/index.js";
import { columnOfStage } from "./columns.js";
import { briefOf, cycleOf } from "./cycle.js";
import { rowStageOf } from "./detail-stage.js";
import { engineTasks, stageFor, stageIdFor } from "./engine-tasks.js";
import { ledgerOf } from "./ledger.js";
import { prOf } from "./pr.js";
import { pendingProposals } from "./proposal-rows.js";
import { questionCounts, questionFields } from "./question-counts.js";
import { queueViews } from "./queue.js";
import { taskRowOf } from "./rows.js";
import type { BoardRow } from "./schema-row.js";
import { tokenFields } from "./token-fields.js";
import type { BoardPorts } from "./types.js";
import { waitingOf } from "./waiting.js";

export const boardRows = async (
	ports: BoardPorts,
	trackerId: string,
): Promise<BoardRow[]> => {
	const tasks = ports.store.listTasks({ projectId: trackerId });
	const cores = await engineTasks(ports);
	const keyOf = new Map(tasks.map((task) => [task.id, task.key]));
	const resolver = pinResolver(ports.store, ports.engine());
	const questions = questionCounts(ports.store.listOpenQuestions());
	const queues = await queueViews(ports, cores);
	const proposals = pendingProposals(ports);

	return tasks.map((task) => {
		const core = cores.get(task.id);
		const pinned = taskPinned(ports.store, resolver, task, core);
		const children = tasks.filter((child) => child.parentTaskId === task.id);
		const counted = children.filter((child) => child.stage !== Stage.Canceled);
		const parentKey = task.parentTaskId
			? keyOf.get(task.parentTaskId)
			: undefined;

		const row = taskRowOf(ports.store, task, core);
		const cycle = cycleOf(ports, task, core, pinned);
		const stageFields = rowStageOf(pinned, stageIdFor(task, core));

		return {
			...row,
			column: columnOfStage(stageFor(task, core)),
			...stageFields,
			...questionFields(
				questions.get(task.id),
				stageFields.stage,
				stageFields.attention,
			),
			ledger: ledgerOf(core),
			pr: prOf(core),
			waiting: waitingOf(pinned, core),
			queue: queues.get(task.id) ?? null,
			proposal: proposals.get(task.id) ?? null,
			effectError: core ? shownFailure(pinned, core) : null,
			stopping: false,
			...tokenFields(ports, task, core),
			...(cycle ? { cycle: briefOf(cycle) } : {}),
			...(parentKey ? { epic: parentKey } : {}),
			...(row.blockedBy.length > 0 ? { blockedOn: row.blockedBy } : {}),
			...(children.length > 0
				? {
						progress: {
							done: counted.filter((child) => child.stage === Stage.Done)
								.length,
							total: counted.length,
						},
					}
				: {}),
		};
	});
};
