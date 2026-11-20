import { describe, expect, it } from "vitest";
import { openDatabase } from "../store/test-db.js";
import { createNotifier, WINDOW_MS } from "./notifier.js";
import {
	DIGEST_EVERY_MS,
	type OpenQuestionRef,
	questionsMessage,
} from "./questions.js";
import { type Message, NotifyMode } from "./types.js";

const MIN = 60_000;

const rig = () => {
	const db = openDatabase();
	const sent: Message[] = [];
	const warns: string[] = [];
	const state = {
		now: 10_000_000,
		mode: NotifyMode.Attention,
		fail: false,
		open: [] as OpenQuestionRef[],
		// The stage each task is in as the projection pass sees it.
		stage: new Map<string, string>(),
		// Tasks the pass no longer sees (deleted).
		gone: new Set<string>(),
	};
	const boot = () =>
		createNotifier({
			db,
			send: async (message) => {
				if (state.fail) {
					throw new Error("push down");
				}

				sent.push(message);
			},
			mode: async () => state.mode,
			now: () => state.now,
			warn: (message) => warns.push(message),
			questions: () => state.open,
		});
	let notifier = boot();
	// One projection pass: every task the questions name, then the end of the pass.
	const pass = async () => {
		const ids = new Set([
			...state.open.map((ref) => ref.taskId),
			...state.stage.keys(),
		]);

		for (const taskId of ids) {
			if (state.gone.has(taskId)) {
				continue;
			}

			notifier.task({
				taskId,
				key: taskId.toUpperCase(),
				title: "t",
				stage: state.stage.get(taskId) ?? "working",
				counter: 0,
				attention: false,
				reason: null,
				selfHealing: false,
			});
		}

		await notifier.pass();
	};
	const after = async (ms: number) => {
		state.now += ms;
		await pass();
	};
	const ask = (taskId: string, key: string) => state.open.push({ taskId, key });

	return {
		state,
		sent,
		warns,
		pass,
		after,
		ask,
		restart: () => {
			notifier = boot();
		},
	};
};

const ready = async () => {
	const r = rig();

	// The first pass ever only records where tasks stand.
	await r.pass();

	return r;
};

describe("the digest message", () => {
	it("names the count and each task once", () => {
		expect(
			questionsMessage([
				{ taskId: "a", key: "ABC-1" },
				{ taskId: "a", key: "ABC-1" },
				{ taskId: "b", key: "ABC-2" },
			]),
		).toEqual({
			title: "3 questions wait for you (ABC-1, ABC-2)",
			body: "/plugins/gaffer-bb/all/board",
		});
	});

	it("says one question in the singular and shortens a long list of tasks", () => {
		expect(questionsMessage([{ taskId: "a", key: "ABC-1" }]).title).toBe(
			"1 question waits for you (ABC-1)",
		);

		const many = Array.from({ length: 8 }, (_, index) => ({
			taskId: `t${index}`,
			key: `ABC-${index + 1}`,
		}));

		expect(questionsMessage(many).title).toBe(
			"8 questions wait for you (ABC-1, ABC-2, ABC-3, ABC-4, ABC-5, ABC-6, +2 more)",
		);
	});
});

describe("the question digest", () => {
	it("sends nothing while no question is open", async () => {
		const r = await ready();

		await r.after(10 * MIN);

		expect(r.sent).toEqual([]);
	});

	it("collects questions that arrive within the window into one message, not one push each", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		await r.after(0);
		r.ask("abc-2", "ABC-2");
		await r.after(10_000);
		r.ask("abc-1", "ABC-1");
		await r.after(WINDOW_MS - 20_000);

		expect(r.sent).toEqual([]);

		await r.after(20_000);

		expect(r.sent).toEqual([
			{
				title: "3 questions wait for you (ABC-1, ABC-2)",
				body: "/plugins/gaffer-bb/all/board",
			},
		]);
	});

	it("sends again no sooner than six hours after the last digest, with what is open then", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		await r.after(0);
		await r.after(WINDOW_MS);
		expect(r.sent).toHaveLength(1);

		// A new question an hour later waits for the six hours to pass.
		await r.after(60 * MIN);
		r.ask("abc-2", "ABC-2");
		await r.after(0);
		await r.after(WINDOW_MS);
		await r.after(4 * 60 * MIN);
		expect(r.sent).toHaveLength(1);

		await r.after(DIGEST_EVERY_MS - 60 * MIN - WINDOW_MS - 4 * 60 * MIN - 1);
		expect(r.sent).toHaveLength(1);

		await r.after(1);
		expect(r.sent).toHaveLength(2);
		expect(r.sent[1]?.title).toBe("2 questions wait for you (ABC-1, ABC-2)");

		// And six hours later the unanswered ones are mentioned again, once.
		await r.after(DIGEST_EVERY_MS - 1);
		expect(r.sent).toHaveLength(2);
		await r.after(1 + WINDOW_MS);
		expect(r.sent).toHaveLength(3);
	});

	it("keeps the spacing over a restart of the plugin", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		await r.after(0);
		await r.after(WINDOW_MS);
		expect(r.sent).toHaveLength(1);

		r.restart();
		await r.after(0);
		await r.after(2 * 60 * MIN);
		r.restart();
		await r.after(60 * MIN);

		expect(r.sent).toHaveLength(1);
	});

	it("goes quiet once every question is answered, and the next batch waits its window again", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		await r.after(0);
		await r.after(WINDOW_MS - 1);

		r.state.open = [];
		await r.after(MIN);
		r.ask("abc-1", "ABC-1");
		await r.after(0);
		await r.after(WINDOW_MS - 1);

		expect(r.sent).toEqual([]);

		await r.after(1);
		expect(r.sent).toHaveLength(1);
	});

	it("leaves out questions of tasks that are done, canceled or gone", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		r.ask("abc-2", "ABC-2");
		r.state.stage.set("abc-1", "done");
		r.state.stage.set("abc-2", "working");
		await r.after(0);
		await r.after(WINDOW_MS);

		expect(r.sent.map((message) => message.title)).toEqual([
			"1 question waits for you (ABC-2)",
		]);
	});

	it("leaves out a task the pass no longer sees", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		r.ask("abc-3", "ABC-3");
		r.state.gone.add("abc-3");
		await r.after(0);
		await r.after(WINDOW_MS);

		expect(r.sent.map((message) => message.title)).toEqual([
			"1 question waits for you (ABC-1)",
		]);
	});

	it("is silent with notify off, and speaks once it is on again", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		r.state.mode = NotifyMode.Off;
		await r.after(0);
		await r.after(WINDOW_MS + MIN);
		expect(r.sent).toEqual([]);

		r.state.mode = NotifyMode.All;
		await r.after(MIN);
		await r.after(WINDOW_MS);
		expect(r.sent).toHaveLength(1);
	});

	it("logs a failed send, tries again after a window and not on every pass, and never sends twice", async () => {
		const r = await ready();

		r.ask("abc-1", "ABC-1");
		r.state.fail = true;
		await r.after(0);
		await r.after(WINDOW_MS);

		expect(r.warns).toEqual([
			expect.stringContaining("could not send the question digest"),
		]);

		await r.after(1_000);
		await r.after(1_000);
		expect(r.warns).toHaveLength(1);

		r.state.fail = false;
		await r.after(WINDOW_MS);
		expect(r.sent).toHaveLength(1);
		await r.after(WINDOW_MS);
		expect(r.sent).toHaveLength(1);
	});

	it("sends no digest when the plugin gives no question source", async () => {
		const db = openDatabase();
		const sent: Message[] = [];
		let now = 1;
		const notifier = createNotifier({
			db,
			send: async (message) => {
				sent.push(message);
			},
			mode: async () => NotifyMode.Attention,
			now: () => now,
			warn: () => {},
		});

		await notifier.pass();
		now += 24 * 60 * MIN;
		await notifier.pass();

		expect(sent).toEqual([]);
	});
});
