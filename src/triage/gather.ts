import { EXCERPT_CHARS, scanThreads, tail } from "../import/index.js";
import type { Store } from "../store/index.js";
import type { TriagePorts } from "./ports.js";
import {
	type Gathered,
	type Source,
	SourceKind,
	type TaskSource,
} from "./types.js";

export type Marks = Pick<Store, "getTriageMark" | "pendingProposalOf">;

// A source that did not change since its last verdict is not checked again.
export const unchanged = (marks: Marks, source: Source): boolean => {
	const mark = marks.getTriageMark(source.id);

	return mark !== undefined && mark.sourceUpdatedAt >= source.updatedAt;
};

const taskSourceOf = async (
	ports: TriagePorts,
	task: TaskSource,
): Promise<Source | "running"> => {
	const info = await ports.thread(task.threadId).catch(() => null);

	if (info?.status === "active") {
		return "running";
	}

	const output = await ports.output(task.threadId).catch(() => null);

	return {
		kind: SourceKind.Task,
		id: task.taskId,
		ref: task.key,
		title: task.title,
		updatedAt: Math.max(task.taskUpdatedAt, info?.updatedAt ?? 0),
		link: `@thread:${task.threadId}`,
		threadId: task.threadId,
		bbProjectId: task.bbProjectId,
		bbProjectName: task.bbProjectName,
		task,
		column: null,
		note: null,
		status: info?.status ?? "unknown",
		tail: tail(output, EXCERPT_CHARS),
	};
};

// Both sources, minus what did not change and what already waits for the owner. No model runs here.
export const gather = async (
	ports: TriagePorts,
	marks: Marks,
	days: number,
): Promise<Gathered> => {
	const scan = await scanThreads(ports, days);
	const sources: Source[] = [];
	let skipped = 0;
	let running = scan.running.length;

	for (const task of await ports.tasks()) {
		if (marks.pendingProposalOf(task.taskId)) {
			skipped += 1;
			continue;
		}

		const source = await taskSourceOf(ports, task);

		if (source === "running") {
			running += 1;
		} else if (unchanged(marks, source)) {
			skipped += 1;
		} else {
			sources.push(source);
		}
	}

	for (const candidate of scan.candidates) {
		const source: Source = {
			kind: SourceKind.Thread,
			id: candidate.id,
			ref: candidate.id,
			title: candidate.title,
			updatedAt: candidate.updatedAt,
			link: candidate.link,
			threadId: candidate.id,
			bbProjectId: candidate.bbProjectId,
			bbProjectName: candidate.bbProjectName,
			task: null,
			column: candidate.column,
			note: candidate.note,
			status: candidate.status,
			tail: candidate.excerpt,
		};

		if (unchanged(marks, source)) {
			skipped += 1;
		} else {
			sources.push(source);
		}
	}

	return { sources, skipped, running };
};
