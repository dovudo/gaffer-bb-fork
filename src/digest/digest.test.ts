import { describe, expect, it } from "vitest";
import { digestWorld, HOUR, MORNING } from "./digest-world.js";
import { CHECK_EVERY_MS, RETRY_MS } from "./service.js";
import { digestMessage, tokensText } from "./text.js";

// A world whose owner closed «Сводка» at 08:00: a task done since, one waiting, one stuck, two stops Gaffer
// handled, one brief written, and tokens spent.
const busyDay = async () => {
	const w = digestWorld();
	const old = w.task("Old");
	const done = w.task("Ship sum");
	const waiting = w.task("Add mail");
	const stuck = w.task("Long build");

	w.visit(old.id, "done", "done", MORNING - 30 * HOUR);
	w.visit(done.id, "building", "working", MORNING - 3 * HOUR);
	w.visit(stuck.id, "building", "working", MORNING - 7 * HOUR);
	w.thread(done.id, "thr-1", 1000, MORNING - 3 * HOUR);
	await w.boot().seen();

	w.visit(done.id, "done", "done", MORNING + HOUR);
	w.visit(waiting.id, "needs_human", "needsYou", MORNING + HOUR);
	w.said(
		done.id,
		"Gaffer: the work stopped on a connection or service failure; retried it by itself (1 of 3).",
		MORNING + HOUR,
	);
	w.said(
		done.id,
		"Gaffer: the merge stopped on a conflict in a.ts; sent the agent to resolve it by itself (1 of 2).",
		MORNING + HOUR,
	);
	w.said(done.id, "Gaffer: retried it by itself (1 of 3).", MORNING - HOUR);
	w.store.recordThreadTokens("thr-1", 4000);
	w.thread(waiting.id, "thr-2", 250_000, MORNING + HOUR);
	w.state.now = MORNING + 2 * HOUR;

	return { w, done, waiting, stuck };
};

describe("«Сводка» (ADR 0074)", () => {
	it("reads what happened since the owner's last look and what waits now", async () => {
		const { w } = await busyDay();

		expect(await w.boot().view()).toEqual({
			since: MORNING,
			until: MORNING + 2 * HOUR,
			done: [{ key: "ABC-2", title: "Ship sum" }],
			waiting: [
				{
					key: "ABC-3",
					title: "Add mail",
					question: "Принять результат?",
					recommended: "Принять",
					since: MORNING + HOUR,
				},
			],
			handled: {
				outages: 1,
				conflicts: 1,
				briefs: 0,
				rules: 0,
				ruleIds: [],
			},
			stuck: [
				{
					key: "ABC-4",
					title: "Long build",
					lane: "working",
					since: MORNING - 7 * HOUR,
				},
			],
			tokens: [{ project: "ABC", tokens: 253_000 }],
			tokensExact: true,
			goals: [],
			backlog: 0,
		});
	});

	it("totals the tokens of each goal that changed in the period (ADR 0076)", async () => {
		const w = digestWorld();
		const goal = (title: string) => w.task(title);
		const child = (parentTaskId: string, title: string) =>
			w.store.createTask({
				projectId: w.task("x").projectId,
				title,
				parentTaskId,
			});
		const busy = goal("Busy goal");
		const quiet = goal("Quiet goal");
		const a = child(busy.id, "a");
		const b = child(busy.id, "b");
		const c = child(quiet.id, "c");
		const old = new Date(MORNING - 30 * HOUR).toISOString();

		w.db.prepare("UPDATE tasks SET updated_at = ?").run(old);
		w.thread(a.id, "thr-a", 8_000_000, MORNING - 30 * HOUR);
		w.thread(b.id, "thr-b", 3_200_000, MORNING - HOUR);
		w.thread(c.id, "thr-c", 900_000, MORNING - 30 * HOUR);

		expect((await w.boot().view()).goals).toEqual([
			{ key: busy.key, title: "Busy goal", tokens: 11_200_000 },
		]);
	});

	it("covers the last day with the threads started in it when nothing was looked at or sent", async () => {
		const w = digestWorld();
		const task = w.task("t");

		w.thread(task.id, "thr-old", 9000, MORNING - 30 * HOUR);
		w.thread(task.id, "thr-new", 500, MORNING - HOUR);

		const digest = await w.boot().view();

		expect(digest.since).toBe(MORNING - 24 * HOUR);
		expect(digest).toMatchObject({
			tokens: [{ project: "ABC", tokens: 500 }],
			tokensExact: false,
		});
	});

	it("words the push in a few lines inside bb's limits", async () => {
		const { w } = await busyDay();
		const message = digestMessage(await w.boot().view());

		expect(message).toEqual({
			title: "Сводка Gaffer: ждут вас 1, готово 1",
			body: "Ждут вас: ABC-3\nГотово: ABC-2\nGaffer сам: 1 повтор после сбоя, 1 конфликт отдан агенту\nЗастряли: ABC-4\nТокены: ABC 253k",
		});
		expect(tokensText(1_250_000)).toBe("1,3M");
	});
	it("counts the stops decided by the owner's rules with the rules' numbers (ADR 0077)", async () => {
		const { w, done, waiting } = await busyDay();
		const rule = (text: string) =>
			w.store.addRule({
				scope: "global",
				text,
				prefer: "",
				sourceTask: null,
				sourceAt: null,
				at: MORNING,
			}).id;
		const first = rule("Первое.");
		const second = rule("Второе.");
		const decided = (ruleId: number, taskId: string, at: number) =>
			w.store.recordRuleUse({
				ruleId,
				taskId,
				counter: 1,
				stage: "needs_human",
				reason: null,
				optionLabel: "Ответить",
				action: "answer",
				at,
			});

		decided(second, done.id, MORNING - HOUR);
		decided(second, done.id, MORNING + HOUR);
		decided(first, waiting.id, MORNING + HOUR);
		decided(second, waiting.id, MORNING + HOUR);

		const view = await w.boot().view();

		expect(view.handled).toMatchObject({ rules: 3, ruleIds: [first, second] });
		expect(digestMessage(view).body).toContain(
			`Gaffer сам: 1 повтор после сбоя, 1 конфликт отдан агенту, по правилам: 3 (№${first}, №${second})`,
		);
	});

	it("counts from the later of the last push and the owner's last look", async () => {
		const { w } = await busyDay();
		const digest = w.boot();

		w.state.now = MORNING - 10 * HOUR;
		await digest.pass();
		w.state.now = MORNING + 2 * HOUR;
		await digest.pass();

		expect((await digest.view()).since).toBe(MORNING + 2 * HOUR);

		w.state.now = MORNING + 3 * HOUR;
		await digest.seen();

		expect((await digest.view()).since).toBe(MORNING + 3 * HOUR);
	});
});

describe("the daily digest push (ADR 0074)", () => {
	it("records the moment on the first pass ever and sends nothing then", async () => {
		const { w } = await busyDay();

		await w.boot().pass();

		expect(w.sent).toEqual([]);
	});

	it("goes out once when the time comes, not again that day nor after a restart", async () => {
		const { w } = await busyDay();
		const digest = w.boot();

		w.state.now = MORNING - 10 * HOUR;
		await digest.pass();
		w.state.now = MORNING + 2 * HOUR;
		await digest.pass();

		expect(w.sent.map((message) => message.title)).toEqual([
			"Сводка Gaffer: ждут вас 1, готово 1",
		]);

		w.state.now += CHECK_EVERY_MS;
		await digest.pass();
		await w.boot().pass();
		w.state.now = MORNING + 20 * HOUR;
		await w.boot().pass();

		expect(w.sent).toHaveLength(1);

		w.state.now = MORNING + 25 * HOUR;
		await w.boot().pass();

		expect(w.sent).toHaveLength(2);
	});

	it("is not sent before its time, when off, or when pushes are off", async () => {
		const { w } = await busyDay();

		w.state.now = MORNING - 10 * HOUR;
		await w.boot().pass();
		w.state.now = MORNING + 2 * HOUR;
		w.state.time = "11:00";
		await w.boot().pass();
		w.state.time = "off";
		w.state.now = MORNING + 4 * HOUR;
		await w.boot().pass();
		w.state.time = "09:00";
		w.state.push = false;
		await w.boot().pass();

		expect(w.sent).toEqual([]);
	});

	it("is not sent on a day when nothing happened and nothing waits", async () => {
		const w = digestWorld();

		w.state.now = MORNING - 10 * HOUR;
		await w.boot().pass();
		w.state.now = MORNING + 2 * HOUR;
		await w.boot().pass();

		expect(w.sent).toEqual([]);
	});

	it("tries a failed push again after a while", async () => {
		const { w } = await busyDay();
		const digest = w.boot();

		w.state.now = MORNING - 10 * HOUR;
		await digest.pass();
		w.state.now = MORNING + 2 * HOUR;
		w.state.fail = true;
		await digest.pass();
		w.state.fail = false;
		w.state.now += CHECK_EVERY_MS;
		await digest.pass();

		expect(w.sent).toEqual([]);

		w.state.now += RETRY_MS;
		await digest.pass();

		expect(w.sent).toHaveLength(1);
	});

	it("mentions the backlog review when it flagged tasks that still wait (ADR 0079)", async () => {
		const w = digestWorld();
		const flagged = (title: string) => {
			const task = w.task(title);
			const reviewId = w.store.addBacklogReview(
				task.projectId,
				[task.id],
				MORNING,
			);

			w.store.finishBacklogReview(
				reviewId,
				[],
				[
					{
						taskId: task.id,
						verdict: "stale",
						why: "Устарела",
						evidence: "e",
						duplicateOf: null,
					},
				],
				MORNING,
			);
		};

		expect((await w.boot().view()).backlog).toBe(0);

		flagged("Старая");
		flagged("Ещё старая");

		const view = await w.boot().view();

		expect(view.backlog).toBe(2);
		expect(digestMessage(view).body).toContain(
			"Бэклог: 2 задачи выглядят устаревшими — во «Входящих»",
		);
	});
});
