import { clipQuestion } from "../autonomy/index.js";
import { checkedCall, type Engine, pinResolver } from "../engine/index.js";
import { ownerAnswerText } from "../prompt/index.js";
import { rolesUnder } from "../spec/index.js";
import {
	CommentKind,
	type OwnerQuestion,
	type Store,
	type Task,
} from "../store/index.js";
import type { Threads } from "../threads/index.js";

// The flow's own action that returns a parked task to its builder with a person's answer (ADR 0045).
export const ANSWER_EFFECT = "answer";

export const MAX_ANSWER = 4000;

// Where an answer went: into the live builder thread, through the flow's `answer` action that took the task
// out of needs_human, or only into the store, to be read by the next round's start prompt.
export enum Delivery {
	Live = "live",
	Resumed = "resumed",
	NextRound = "next_round",
}

export type AnswerDeps = {
	store: Store;
	engine: () => Engine | null;
	threads: Threads;
	changed: () => void;
};

export type Answered =
	| {
			ok: true;
			question: OwnerQuestion;
			delivery: Delivery;
			// Why the answer waits for the next round although a faster way was tried; null otherwise.
			note: string | null;
	  }
	| { ok: false; reason: string };

const refuse = (reason: string): Answered => ({ ok: false, reason });

const shown = (text: string) =>
	text.length <= 120 ? text : `${text.slice(0, 120)}...`;

const alive = async (threads: Threads, threadId: string) => {
	try {
		const info = await threads.get(threadId);

		return !info.deleted && info.status !== "error";
	} catch {
		return false;
	}
};

// The task's builder thread when it is working on the task now: the thread of the core task, in a stage whose
// pin says a builder works there (never by the stage's name), and still alive in bb.
const liveBuilder = async (
	deps: AnswerDeps,
	engine: Engine,
	task: Task,
): Promise<string | undefined> => {
	const link = engine.store.getCoreTask(task.id);
	const core = link ? await engine.core.getTask(link.coreTaskId) : undefined;
	const threadId = core?.data.threadId;

	if (!core || !threadId) {
		return undefined;
	}

	const roles = rolesUnder(
		pinResolver(deps.store, engine).ofTask(core),
		core.stageName,
	);

	return roles.builder && (await alive(deps.threads, threadId))
		? threadId
		: undefined;
};

// A person's answer to a question of the queue (RPC `questionAnswer`, CLI `answer`; ADR 0057). The answer is
// stored first and kept as a user comment. Then, in this order: to the live builder thread; for a blocking
// question of a parked task through the flow's `answer` action (the same path a click on "Answer and continue"
// takes), once no other blocking question of the task waits; else it stays for the next round's start prompt.
// A delivery that fails never loses the answer.
export const answerQuestion = async (
	deps: AnswerDeps,
	input: { id: number; answer: string; author: string; taskId?: string },
): Promise<Answered> => {
	const text = clipQuestion(input.answer.trim(), MAX_ANSWER);

	if (!input.answer.trim()) {
		return refuse("the answer must not be blank");
	}

	const { store } = deps;
	const asked = store.getOwnerQuestion(input.id);

	if (!asked || (input.taskId && asked.taskId !== input.taskId)) {
		return refuse(`there is no question #${input.id} on this task`);
	}

	if (asked.answer !== null) {
		return refuse(`question #${asked.id} was answered already`);
	}

	const task = store.getTaskById(asked.taskId);

	if (!task) {
		return refuse(`the task of question #${asked.id} is gone`);
	}

	if (!store.answerOwnerQuestion(asked.id, text)) {
		return refuse(`question #${asked.id} was answered already`);
	}

	const question = store.getOwnerQuestion(asked.id) ?? asked;

	store.addComment({
		taskId: task.id,
		kind: CommentKind.User,
		authorName: input.author,
		body: `Re question #${asked.id} (${shown(asked.question)}): ${text}`,
	});
	deps.changed();

	const engine = deps.engine();

	if (!engine) {
		return {
			ok: true,
			question,
			delivery: Delivery.NextRound,
			note: "the Gaffer engine is starting; the answer is stored for the next round",
		};
	}

	const threadId = await liveBuilder(deps, engine, task);

	if (threadId) {
		try {
			await deps.threads.send(threadId, ownerAnswerText(asked, text));

			return { ok: true, question, delivery: Delivery.Live, note: null };
		} catch (error) {
			return {
				ok: true,
				question,
				delivery: Delivery.NextRound,
				note: `could not reach the live thread (${error instanceof Error ? error.message : String(error)}); the answer is stored for the next round`,
			};
		}
	}

	const otherBlocking = store
		.listOwnerQuestions(task.id)
		.some((item) => item.blocking && item.answer === null);

	if (!asked.blocking || otherBlocking) {
		return { ok: true, question, delivery: Delivery.NextRound, note: null };
	}

	const resumed = await checkedCall(
		engine,
		task.id,
		ANSWER_EFFECT,
		async () => undefined,
	);

	if (resumed.ok) {
		deps.changed();

		return { ok: true, question, delivery: Delivery.Resumed, note: null };
	}

	return {
		ok: true,
		question,
		delivery: Delivery.NextRound,
		note: `the task could not be resumed (${resumed.reason}); the answer is stored for the next round`,
	};
};
