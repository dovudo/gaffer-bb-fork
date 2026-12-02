import { pinResolver, shownFailure, taskPinned } from "../engine/index.js";
import { readPrStatus } from "../goals/index.js";
import { Stage } from "../store/index.js";
import { askFields } from "./ask-fields.js";
import { briefQuestionOf } from "./brief-view.js";
import { columnOfStage } from "./columns.js";
import { briefOf, cycleOf } from "./cycle.js";
import { rowStageOf } from "./detail-stage.js";
import { engineTasks, stageFor, stageIdFor } from "./engine-tasks.js";
import { goalRowFields } from "./goal-rows.js";
import { goalSpendOf } from "./goal-spend.js";
import { hermesRows } from "./hermes-rows.js";
import { ledgerOf } from "./ledger.js";
import { machineLineOf, machineNames } from "./machine-line.js";
import { prOf } from "./pr.js";
import { pendingProposals } from "./proposal-rows.js";
import {
	firstQuestions,
	questionCounts,
	questionFields,
} from "./question-counts.js";
import { queueViews } from "./queue.js";
import { returnNoticeOf } from "./review-returns.js";
import { reviewOf } from "./review-row.js";
import { taskRowOf } from "./rows.js";
import type { ReturnNotice, ReviewView } from "./schema-review-lane.js";
import type { BoardRow } from "./schema-row.js";
import { linearRows } from "./sync-rows.js";
import { tokenFields } from "./token-fields.js";
import type { BoardPorts } from "./types.js";
import { waitingOf } from "./waiting.js";
import { waitingSinceOf } from "./waiting-since.js";

// The row's review fields only where they apply: absent elsewhere, as an older server sends them.
const reviewFieldOf = (
	review: ReviewView | undefined,
	notice: ReturnNotice | undefined,
) => ({
	...(review ? { review } : {}),
	...(notice ? { reviewReturn: notice } : {}),
});

const reviewRowFields = (
	review: ReviewView | undefined,
	notice: Parameters<typeof returnNoticeOf>[0],
	stage: string,
) => reviewFieldOf(review, returnNoticeOf(notice, stage, review !== undefined));

export const boardRows = async (
	ports: BoardPorts,
	trackerId: string,
): Promise<BoardRow[]> => {
	const tasks = ports.store.listTasks({ projectId: trackerId });
	const cores = await engineTasks(ports);
	const keyOf = new Map(tasks.map((task) => [task.id, task.key]));
	const resolver = pinResolver(ports.store, ports.engine());
	const open = ports.store.listOpenQuestions();
	const questions = questionCounts(open);
	const firsts = firstQuestions(open);
	const queues = await queueViews(ports, cores);
	const names = await machineNames(ports);
	const briefs = new Map(
		ports.store.listBriefs().map((item) => [item.taskId, item]),
	);
	const proposals = pendingProposals(ports);
	const hermes = hermesRows(ports.store);
	const waits = waitingSinceOf(ports, trackerId);
	const linear = linearRows(ports.store);
	const returns = new Map(
		ports.store.listReviewReturns().map((item) => [item.taskId, item]),
	);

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
		const goal = goalRowFields(ports.store, task, children);
		const asked = questionFields(
			questions.get(task.id),
			stageFields.stage,
			stageFields.attention,
		);

		return {
			...row,
			column: columnOfStage(stageFor(task, core)),
			...stageFields,
			...asked,
			// A closed task's leftover questions name nothing, as they count nothing.
			...askFields(
				asked.openQuestions > 0 ? firsts.get(task.id) : undefined,
				core,
			),
			...briefQuestionOf(briefs.get(task.id), core),
			...hermes.get(task.id),
			...linear.get(task.id),
			ledger: ledgerOf(core),
			pr: prOf(core, readPrStatus(ports.store, task.id)),
			waiting: waitingOf(pinned, core),
			waitingSince: waits.get(task.id) ?? null,
			queue: queues.get(task.id) ?? null,
			machineLine: machineLineOf(ports, names, core),
			proposal: proposals.get(task.id) ?? null,
			effectError: core ? shownFailure(pinned, core) : null,
			...reviewRowFields(
				reviewOf(
					ports,
					pinned,
					core,
					stageFields.stage,
					questions.get(task.id)?.blocking ?? 0,
				),
				returns.get(task.id),
				stageFields.stage,
			),
			stopping: false,
			...tokenFields(ports, task, core),
			...(cycle ? { cycle: briefOf(cycle) } : {}),
			...(parentKey ? { epic: parentKey } : {}),
			...(row.blockedBy.length > 0 ? { blockedOn: row.blockedBy } : {}),
			...goal,
			...goalSpendOf(ports, task, children, (taskId) => cores.get(taskId)),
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
