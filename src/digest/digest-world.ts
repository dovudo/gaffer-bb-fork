import type { Message } from "../notify/index.js";
import { openDatabase, openStore } from "../store/test-db.js";
import { createDigest } from "./service.js";
import { digestReads } from "./sql.js";

export const HOUR = 60 * 60_000;
// 20 Nov 2026, 08:00 local time of the machine the tests run on.
export const MORNING = new Date(2026, 10, 20, 8, 0).getTime();

// A store with a project, a fake KV, a recording sender and a clock, for the digest (ADR 0074). Tests only.
export const digestWorld = () => {
	const db = openDatabase();
	const store = openStore(db);
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const kvData = new Map<string, unknown>();
	const sent: Message[] = [];
	const state = { now: MORNING, time: "09:00", push: true, fail: false };
	const kv = {
		get: async (key: string) => kvData.get(key),
		set: async (key: string, value: unknown) => {
			kvData.set(key, structuredClone(value));
		},
	};
	const iso = (at: number) => new Date(at).toISOString();

	const task = (title: string) =>
		store.createTask({ projectId: project.id, title });

	const visit = (taskId: string, stage: string, lane: string, at: number) =>
		store.recordStageVisit({ taskId, stage, lane, at });

	const said = (taskId: string, body: string, at: number) =>
		db
			.prepare(
				"INSERT INTO comments (task_id, kind, author_name, body, created_at) VALUES (?, 'system', 'Gaffer', ?, ?)",
			)
			.run(taskId, body, iso(at));

	const thread = (
		taskId: string,
		threadId: string,
		tokens: number,
		at: number,
	) => {
		store.attachThread({
			taskId,
			threadId,
			presetName: "claude-builder",
			title: "b",
		});
		store.recordThreadTokens(threadId, tokens);
		db.prepare(
			"UPDATE task_threads SET attached_at = ? WHERE thread_id = ?",
		).run(iso(at), threadId);
	};

	const boot = () =>
		createDigest({
			reads: digestReads(db),
			kv,
			ask: async () => ({
				question: "Принять результат?",
				recommended: "Принять",
				now: null,
			}),
			send: async (message) => {
				if (state.fail) {
					throw new Error("push down");
				}

				sent.push(message);
			},
			now: () => state.now,
			schedule: async () => ({ time: state.time, push: state.push }),
			warn: () => {},
		});

	return { db, store, state, sent, kvData, task, visit, said, thread, boot };
};
