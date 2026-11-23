import { readContract } from "../contract/index.js";
import { pinResolver, taskPinned } from "../engine/index.js";
import { agentReport } from "./agent-report.js";
import { changedFiles } from "./changed-files.js";
import { requireTaskByKey } from "./detail.js";
import { engineTaskOf, stageIdFor } from "./engine-tasks.js";
import {
	criteriaOf,
	diffOf,
	doneLines,
	risksOf,
	stepsOf,
} from "./review-decision-parts.js";
import { reviewOf } from "./review-row.js";
import type { ReviewDecision } from "./schema-review-lane.js";
import type { BoardPorts } from "./types.js";

const contractOf = (ports: BoardPorts, taskId: string) => {
	try {
		return readContract(ports.store, taskId);
	} catch {
		return undefined;
	}
};

// The decision packet of a task in a Review stage (ADR 0084); null for any other task.
export const reviewDecisionOf = async (
	ports: BoardPorts,
	key: string,
): Promise<ReviewDecision | null> => {
	const { store } = ports;
	const task = requireTaskByKey(ports, key);
	const core = await engineTaskOf(ports, task.id).catch(() => undefined);

	if (!core) {
		return null;
	}

	const pinned = taskPinned(
		store,
		pinResolver(store, ports.engine()),
		task,
		core,
	);
	const blocking = store
		.listOwnerQuestions(task.id)
		.filter((item) => item.blocking && item.answer === null).length;
	const review = reviewOf(
		ports,
		pinned,
		core,
		stageIdFor(task, core),
		blocking,
	);

	if (!review) {
		return null;
	}

	const { data } = core;
	const contract = contractOf(ports, task.id);
	const files = data.review
		? await changedFiles(ports, core, data.review.reviewedSha, task)
		: [];
	const report = await agentReport(ports, data.threadId);

	return {
		review,
		done: doneLines(report.summary, contract),
		...stepsOf(data.preCheck, contract),
		criteria: criteriaOf(contract),
		unchecked: data.preCheck?.unchecked ?? null,
		diff: diffOf(files),
		...risksOf(data.preCheck, files),
		threadId: data.threadId ?? null,
	};
};
