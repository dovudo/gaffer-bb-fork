import { checkedCall, coreTaskOf, type Engine } from "../engine/index.js";
import { CommentKind, type Task } from "../store/index.js";

export const ASK_EFFECT = "ask";

// A question travels in the task's data, a comment, the reason on the card and a push: a runaway agent (or
// hostile text it was fed) must not make those arbitrarily long. Longer text is cut and says so.
export const MAX_QUESTION = 2000;

export const clipQuestion = (text: string, limit = MAX_QUESTION): string => {
	if (text.length <= limit) {
		return text;
	}

	return `${text.slice(0, limit)}… [truncated: ${text.length - limit} chars]`;
};
export const QUEUED = "is already on its way to a person";

type Asker = { comment: string; authorName: string; threadId: string };

// Parks the task for a person through the flow's `ask` action (ADR 0045). Under the project key and after
// the gate, `prepare` stores the question in the core task's data (the effect consumes it as the reason) and
// writes the agent's comment; a refusal after that clears the question again. Returns the refusal reason.
export const askPerson = async (
	engine: Engine,
	task: Task,
	asked: string,
	asker: Asker,
): Promise<{ ok: true } | { ok: false; reason: string }> => {
	const question = clipQuestion(asked);
	const comment = clipQuestion(asker.comment, MAX_QUESTION + 100);
	const link = engine.store.getCoreTask(task.id);
	let written = false;

	const result = await checkedCall(engine, task.id, ASK_EFFECT, async () => {
		if (!link) {
			return "Gaffer: the task has no core task yet";
		}

		const waiting = await engine.core.getTask(link.coreTaskId);

		if (waiting?.data.question) {
			return `Gaffer: a question of this task ${QUEUED}`;
		}

		await engine.core.update(link.coreTaskId, (latest) => ({
			...latest,
			question,
		}));
		written = true;
		engine.store.addComment({
			taskId: task.id,
			kind: CommentKind.Agent,
			authorName: asker.authorName,
			threadId: asker.threadId,
			body: comment,
		});

		return undefined;
	});

	if (!result.ok && written && link) {
		await engine.core.update(link.coreTaskId, (latest) => ({
			...latest,
			question: null,
		}));
	}

	return result.ok ? { ok: true } : { ok: false, reason: result.reason };
};

// Whether the thread is the task's builder: the core task's own threadId, not an attached helper.
export const isBuilderOf = async (
	engine: Engine,
	task: Task,
	threadId: string,
) => (await coreTaskOf(engine, task.id))?.data.threadId === threadId;
