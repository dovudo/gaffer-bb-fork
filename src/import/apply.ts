import { z } from "zod";
import { FlowKind } from "./types.js";

export const applyItem = z.strictObject({
	threadId: z.string().regex(/^thr_[A-Za-z0-9]+$/),
	// A real Gaffer project id (tracker id), never "all".
	tracker: z.string().min(1),
	title: z.string().trim().min(1).max(200),
	description: z.string().trim().max(10_000),
	flow: z.enum(FlowKind),
});

export type ApplyItem = z.infer<typeof applyItem>;

export type ApplyPorts = {
	// The ordinary Gaffer create: backlog, not started.
	create: (input: {
		tracker: string;
		title: string;
		description: string;
	}) => Promise<{ id: string; key: string }>;
	// A reference link: idle, never the task's build thread, never stopped by Gaffer while idle.
	attach: (taskId: string, threadId: string, title: string) => void;
	comment: (taskId: string, body: string) => void;
	// Already attached to a task: a second apply does not make a duplicate.
	attachedTo: (threadId: string) => string | null;
};

export type Applied = {
	created: { key: string; threadId: string }[];
	skipped: { threadId: string; reason: string }[];
};

export const IMPORT_AUTHOR = "Unfinished-thread triage";

export const contextComment = (item: ApplyItem) =>
	[
		`Created from the unfinished thread @thread:${item.threadId} (the thread is attached to the task for reference; the thread itself was not changed).`,
		`Flow type per the analyst: ${item.flow}.`,
		"",
		item.description,
	].join("\n");

// Creates the chosen proposals in the backlog; starts nothing and leaves the source threads as they are.
export const applyProposals = async (
	ports: ApplyPorts,
	items: readonly ApplyItem[],
): Promise<Applied> => {
	const applied: Applied = { created: [], skipped: [] };

	for (const item of items) {
		const already = ports.attachedTo(item.threadId);

		if (already) {
			applied.skipped.push({
				threadId: item.threadId,
				reason: `already attached to ${already}`,
			});
			continue;
		}

		const task = await ports.create({
			tracker: item.tracker,
			title: item.title,
			description: item.description,
		});

		ports.attach(task.id, item.threadId, `Source thread: ${item.title}`);
		ports.comment(task.id, contextComment(item));
		applied.created.push({ key: task.key, threadId: item.threadId });
	}

	return applied;
};
