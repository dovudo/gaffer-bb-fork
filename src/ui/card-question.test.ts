import { describe, expect, it } from "vitest";
import { cardQuestion } from "./card-question.js";
import { OPS_CHECK, SOL_PARKED, TPOPS8_QUESTION } from "./decision-fixtures.js";

describe("cardQuestion", () => {
	it("names the open owner question, clipped to one line", () => {
		const line = cardQuestion({
			stage: "check",
			actions: OPS_CHECK,
			ownerQuestion: { text: TPOPS8_QUESTION.question, blocking: false },
		});

		expect(line.startsWith("❓ Куда добавить импорт отчётов")).toBe(true);
		expect(line.length).toBeLessThanOrEqual(102);
		expect(line.endsWith("…")).toBe(true);
	});

	it("names a pending triage proposal: the proposal is the card's decision (ADR 0063)", () => {
		expect(
			cardQuestion({
				stage: "backlog",
				actions: [],
				proposal: { summary: "Hermes update stopped before the restore" },
			}),
		).toBe("❓ Взять в работу? Hermes update stopped before the restore");
	});

	it("keeps only the first sentence of a proposal's summary", () => {
		expect(
			cardQuestion({
				stage: "backlog",
				actions: [],
				proposal: {
					summary:
						"Обновление Hermes до новой версии прервалось. Осталось восстановить настройки и перезапустить.",
				},
			}),
		).toBe("❓ Взять в работу? Обновление Hermes до новой версии прервалось.");
	});

	it("names the owner brief's question first (ADR 0069)", () => {
		expect(
			cardQuestion({
				stage: "check",
				actions: OPS_CHECK,
				ownerQuestion: { text: TPOPS8_QUESTION.question, blocking: false },
				briefQuestion:
					"Достраивать уже работающий разбор почты или делать отдельный модуль?",
			}),
		).toBe(
			"❓ Достраивать уже работающий разбор почты или делать отдельный модуль?",
		);
	});

	it("says a parked task's stop in short, or the agent's own question", () => {
		const parked = (stopReason: string) =>
			cardQuestion({ stage: "needs_human", actions: SOL_PARKED, stopReason });

		expect(
			parked(
				"AI review did not run: no reviewer is available: codex: the thread ended as error",
			),
		).toBe("❓ Сбой связи — Gaffer повторит сам");
		expect(parked("verify failed after 3 attempts")).toBe(
			"❓ Проверки падают — дать агенту ещё раунд?",
		);
		expect(parked("Нужен доступ к Stripe?")).toBe("❓ Нужен доступ к Stripe?");
	});

	it("asks to take the result of an attention stage with no question", () => {
		expect(cardQuestion({ stage: "check", actions: OPS_CHECK })).toBe(
			"❓ Принять результат?",
		);
	});
});
