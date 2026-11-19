import { afterEach, describe, expect, it, vi } from "vitest";
import {
	FollowUpState,
	HERMES_LABEL,
	HermesAct,
	HermesStage,
} from "../../src/hermes/index.js";
import { Stage } from "../../src/store/index.js";
import { HERMES_MOVES } from "../../src/ui/hermes-moves.js";
import { cardQuestion, triageLine } from "../../src/ui/index.js";
import {
	CLOSED,
	type HermesWorld,
	hermesWorld,
	WAITING,
	WORKING,
} from "./hermes-world.js";

// Hermes inside Gaffer (ADR 0071) over the whole engine: the triage button mirrors the review, the owner answers
// from the card, the sync follows Hermes. The Hermes plugin is its CLI, faked from a recorded review.
vi.setConfig({ testTimeout: 120_000 });

let world: HermesWorld | undefined;

afterEach(() => world?.w.cleanup());

const start = () => {
	world = hermesWorld();

	return world;
};

describe("Hermes as a triage source", () => {
	it("mirrors the open cards, follows Hermes through an answer, a question, a reply and done", async () => {
		const h = start();
		const run = await h.triage();

		// The review finished 20 s ago: it is used as it is, no new review starts.
		expect(h.hermes.calls("review-start")).toEqual([]);
		expect(triageLine(run)).toBe("Найдено: 0 в Gaffer, 2 в Hermes");
		expect(
			h
				.hermesTasks()
				.map((task) => task.title)
				.sort(),
		).toEqual([
			"Ответить на письмо клиента Outreach",
			"Перенести бэкапы TruckPanel на новый сервер",
		]);
		expect(() => h.keyOf(CLOSED)).toThrow();
		expect(h.keyOf(WAITING)).toMatch(/^HRM-\d+$/);
		expect(h.w.store.listTaskLabels(h.w.taskOf(h.keyOf(WAITING)).id)).toEqual([
			HERMES_LABEL,
		]);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Owner);
		expect(h.stageOf(WORKING)).toBe(HermesStage.Hermes);
		// The board card asks the card's own question, not Gaffer's stop line.
		const parked = await h.row(WAITING);

		expect(parked?.hermes).toEqual({ line: "Когда запускать бэкап?" });
		expect(parked && cardQuestion(parked)).toBe("❓ Когда запускать бэкап?");

		// «Ответить» with the second option of each decision.
		expect(await h.answer(WAITING, { d1: 1, d2: 2 })).toEqual({
			ok: true,
			message: null,
		});
		expect(h.hermes.calls("review-send")).toEqual([
			[
				"review-send",
				WAITING,
				"--choice",
				"d1=1",
				"--choice",
				"d2=2",
				"--json",
				"--confirm",
			],
		]);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Hermes);

		// The review read before the answer does not undo it.
		await h.w.settle();
		expect(h.stageOf(WAITING)).toBe(HermesStage.Hermes);

		// Hermes asks back: the card is the owner's again, with the question.
		h.hermes.asks(WAITING, "Какой сервер: старый или новый?");
		await h.minute();
		expect(h.stageOf(WAITING)).toBe(HermesStage.Owner);
		expect((await h.card(WAITING))?.followUp).toMatchObject({
			state: FollowUpState.Asks,
			reply: "Какой сервер: старый или новый?",
		});
		expect((await h.row(WAITING))?.hermes?.line).toBe(
			"Hermes спрашивает: Какой сервер: старый или новый?",
		);

		// The own answer goes as text; Hermes replies without a question: the owner checks.
		await h.answer(WAITING, {}, "Новый");
		expect(h.hermes.calls("review-send").at(-1)).toEqual([
			"review-send",
			WAITING,
			"--text",
			"Новый",
			"--json",
			"--confirm",
		]);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Hermes);
		h.hermes.replied(WAITING, "Готово: расписание на 05:00 включено.");
		await h.minute();
		expect(h.stageOf(WAITING)).toBe(HermesStage.Check);

		// «Сделано» closes the card in Hermes and the task in Gaffer.
		expect((await h.act(WAITING, HermesAct.Done)).ok).toBe(true);
		expect(h.hermes.calls("review-close")).toEqual([
			["review-close", WAITING, "--done", "--json"],
		]);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Done);
	});

	it("follows an answer given outside Gaffer, and a second triage does not duplicate", async () => {
		const h = start();

		await h.triage();
		const keys = [h.keyOf(WAITING), h.keyOf(WORKING)];

		// The owner answered in Telegram: Hermes replied there, Gaffer follows.
		h.hermes.replied(WORKING, "Письмо отправлено.");
		await h.minute();
		expect(h.stageOf(WORKING)).toBe(HermesStage.Check);

		// Two hours later the last review is old: a new one is started and waited for.
		h.w.world.now += 2 * 60 * 60_000;
		const again = await h.triage();

		expect(h.hermes.calls("review-start")).toHaveLength(1);
		expect(again?.hermes).toMatchObject({ phase: "done", created: 0 });
		expect(h.hermesTasks()).toHaveLength(2);
		expect([h.keyOf(WAITING), h.keyOf(WORKING)]).toEqual(keys);
		expect(h.w.store.listHermes()).toHaveLength(2);
	});

	it("closes and puts off cards through Hermes and reads Hermes' refusals in plain words", async () => {
		const h = start();

		await h.triage();

		h.hermes.state.refuseSend =
			"В сессии был ход из Telegram меньше 3 минут назад — подождите.";
		expect(await h.answer(WAITING, {})).toEqual({
			ok: false,
			message:
				"Hermes: В сессии был ход из Telegram меньше 3 минут назад — подождите.",
		});
		expect(h.stageOf(WAITING)).toBe(HermesStage.Owner);
		expect((await h.card(WAITING))?.error).toContain("Telegram");

		// Hermes is still at work on the other card: Hermes' own refusal, the board goes on.
		expect((await h.answer(WORKING, {})).message).toContain("ещё работает");

		expect((await h.act(WAITING, HermesAct.Snooze)).ok).toBe(true);
		expect(h.hermes.calls("review-close").at(-1)).toEqual([
			"review-close",
			WAITING,
			"--snooze",
			"12",
			"--json",
		]);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Later);
		expect((await h.card(WAITING))?.error).toBeNull();

		expect((await h.act(WORKING, HermesAct.Dismiss)).ok).toBe(true);
		expect(h.stageOf(WORKING)).toBe(HermesStage.Dismissed);

		expect(await h.act(WAITING, HermesAct.Open)).toEqual({
			ok: true,
			message: "Сессия Hermes открыта в BB.",
		});
		expect(h.hermes.calls("open")).toEqual([
			["open", WAITING, "--profile", "default"],
		]);
	});

	it("lets only the Hermes card move a mirrored task: no stage actions, board moves refused", async () => {
		const h = start();

		await h.triage();
		const key = h.keyOf(WAITING);

		expect((await h.row(WAITING))?.actions).toEqual([]);
		expect(await h.w.board.task({ key })).toMatchObject({
			actions: [],
			hermes: true,
		});
		await expect(
			h.w.board.runAction({ key, version: 1, effect: "toDone" }),
		).rejects.toThrow(HERMES_MOVES);
		await expect(
			h.w.board.move({ key, version: 1, to: "canceled" }),
		).rejects.toThrow(HERMES_MOVES);
		await expect(
			h.w.board.setStatus({
				key,
				version: 1,
				status: Stage.Canceled,
				force: true,
			}),
		).rejects.toThrow(HERMES_MOVES);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Owner);

		// The card's own actions still move it.
		expect((await h.act(WAITING, HermesAct.Dismiss)).ok).toBe(true);
		expect(h.stageOf(WAITING)).toBe(HermesStage.Dismissed);
	});

	it("waits for a review that already runs instead of starting one", async () => {
		const h = start();

		h.hermes.state.runningReads = 3;
		const run = await h.triage();

		expect(h.hermes.calls("review-start")).toEqual([]);
		expect(h.hermes.calls("review")).toHaveLength(4);
		expect(triageLine(run)).toBe("Найдено: 0 в Gaffer, 2 в Hermes");
	});

	it("skips Hermes in one line when the plugin has no review command", async () => {
		const h = start();

		h.hermes.state.old = true;
		const run = await h.triage();

		expect(triageLine(run)).toBe(
			"Найдено: 0 в Gaffer. Hermes пропущен: Плагин Hermes старой версии: в нём нет команды review. Обновите плагин Hermes.",
		);
		expect(h.hermesTasks()).toEqual([]);
		expect(h.w.store.getProjectByPrefix("HRM")).toBeUndefined();
	});

	it("keeps the board when Hermes is gone after the mirror", async () => {
		const h = start();

		await h.triage();
		h.hermes.state.missing = true;
		await h.minute();

		expect(h.stageOf(WAITING)).toBe(HermesStage.Owner);
		expect(h.w.warns.filter((line) => line.includes("hermes sync"))).toEqual([
			"hermes sync: Плагин Hermes не установлен или выключен.",
		]);
		expect(await h.answer(WAITING, {})).toEqual({
			ok: false,
			message: "Плагин Hermes не установлен или выключен.",
		});
	});
});
