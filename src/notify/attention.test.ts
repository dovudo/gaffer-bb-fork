import { describe, expect, it } from "vitest";
import { attentionRig, HOUR, MIN } from "./attention-rig.js";
import { BRIEF_WAIT_MS } from "./notifier.js";
import { NotifyMode } from "./types.js";

const BRIEF = {
	question: "Встроить разбор в текущий поток?",
	recommended: "Встроить в текущий разбор почты",
	now: "Агент собрал модуль. Тесты зелёные.",
};

const ready = async () => {
	const r = attentionRig();

	// The first pass ever only records where tasks stand.
	await r.pass();

	return r;
};

describe("the push says what is asked (ADR 0074)", () => {
	it("carries the brief's question, the recommended option and the first sentence of now", async () => {
		const r = await ready();

		r.state.stage.set("abc-1", "needs_human");
		r.state.asks.set("abc-1", { ask: BRIEF, final: true });
		await r.after(0);
		await r.after(MIN);

		expect(r.sent).toEqual([
			{
				title: "ABC-1: Встроить разбор в текущий поток?",
				body: "Рекомендую: Встроить в текущий разбор почты. Агент собрал модуль.",
			},
		]);
	});

	it("waits for the brief of the stop, then sends it as soon as it is ready", async () => {
		const r = await ready();
		const fallback = {
			question: "Агент спрашивает",
			recommended: null,
			now: null,
		};

		r.state.stage.set("abc-1", "needs_human");
		r.state.asks.set("abc-1", { ask: fallback, final: false });
		await r.after(0);
		await r.after(MIN);
		await r.after(2 * MIN);

		expect(r.sent).toEqual([]);

		r.state.asks.set("abc-1", { ask: BRIEF, final: true });
		await r.after(MIN);

		expect(r.sent.map((message) => message.title)).toEqual([
			"ABC-1: Встроить разбор в текущий поток?",
		]);
	});

	it("falls back to the stop's wording when the brief does not come within the wait", async () => {
		const r = await ready();

		r.state.stage.set("abc-1", "needs_human");
		r.state.asks.set("abc-1", {
			ask: { question: "Агент спрашивает", recommended: null, now: null },
			final: false,
		});
		await r.after(0);
		await r.after(BRIEF_WAIT_MS - MIN);

		expect(r.sent).toEqual([]);

		await r.after(MIN);

		expect(r.sent).toEqual([
			{ title: "ABC-1: Агент спрашивает", body: "title of abc-1" },
		]);
	});

	it("lists several tasks of one window in one message, one line each", async () => {
		const r = await ready();

		r.state.stage.set("abc-1", "needs_human");
		r.state.stage.set("abc-2", "review");
		r.state.asks.set("abc-1", { ask: BRIEF, final: true });
		await r.after(0);
		await r.after(MIN);

		expect(r.sent).toEqual([
			{
				title: "Ждут вас: 2 задачи",
				body: "ABC-1: Встроить разбор в текущий поток? → Встроить в текущий разбор почты\nABC-2: ?",
			},
		]);
	});
});

describe("the reminder of long waits (ADR 0074)", () => {
	const waiting = async (hours: number) => {
		const r = await ready();

		r.state.remindHours = hours;
		r.state.stage.set("abc-1", "needs_human");
		r.state.asks.set("abc-1", { ask: BRIEF, final: true });
		await r.after(0);
		await r.after(MIN);

		return r;
	};

	it("recalls a task that waited longer than the threshold once, in one message", async () => {
		const r = await waiting(12);

		r.state.stage.set("abc-2", "review");
		await r.after(0);
		await r.after(MIN);
		await r.after(11 * HOUR);

		expect(r.sent).toHaveLength(2);

		await r.after(HOUR);
		await r.after(HOUR);

		expect(r.sent.slice(2)).toEqual([
			{
				title: "Ждут вас больше 12 ч: ABC-1, ABC-2",
				body: "ABC-1: Встроить разбор в текущий поток? → Встроить в текущий разбор почты\nABC-2: ?",
			},
		]);
	});

	it("recalls the same task at most once a day, and not again after a restart", async () => {
		const r = await waiting(12);

		await r.after(12 * HOUR);
		r.restart();
		await r.after(HOUR);
		await r.after(22 * HOUR);

		expect(r.sent.map((message) => message.title)).toEqual([
			"ABC-1: Встроить разбор в текущий поток?",
			"Ждут вас больше 12 ч: ABC-1",
		]);

		await r.after(HOUR);

		expect(r.sent).toHaveLength(3);
	});

	it("does not recall a task that left the stage, nor anything when 0 or notify is off", async () => {
		const off = await waiting(0);

		await off.after(30 * HOUR);
		expect(off.sent).toHaveLength(1);

		const muted = await waiting(12);

		muted.state.mode = NotifyMode.Off;
		await muted.after(30 * HOUR);
		expect(muted.sent).toHaveLength(1);

		const moved = await waiting(12);

		moved.state.stage.set("abc-1", "working");
		await moved.after(30 * HOUR);
		expect(moved.sent).toHaveLength(1);
	});

	it("tries a failed reminder again after a window", async () => {
		const r = await waiting(1);

		r.state.fail = true;
		await r.after(HOUR);
		r.state.fail = false;
		await r.after(MIN / 2);

		expect(r.sent).toHaveLength(1);

		await r.after(MIN);

		expect(r.sent.map((message) => message.title)).toContain(
			"Ждут вас больше 1 ч: ABC-1",
		);
	});
});
