import { describe, expect, it } from "vitest";
import { decisionBrief } from "./decision-brief.js";
import {
	action,
	OPS_CHECK,
	TP7,
	TPOPS8,
	TPOPS8_QUESTION,
} from "./decision-fixtures.js";
import { AnswerTo, BriefKind } from "./decision-types.js";

const ids = (options: readonly { id: string }[]) =>
	options.map((option) => option.id);

describe("decisionBrief", () => {
	it("asks the open non-blocking question of a task in check (TPOPS-8) and answers it with a new round", () => {
		const brief = decisionBrief(TPOPS8);

		expect(brief.kind).toBe(BriefKind.Question);
		expect(brief.question).toBe(TPOPS8_QUESTION.question);
		expect(brief.blocking).toBe(false);
		expect(brief.happened).toEqual([
			"Проверка актуальности (main на 2026-11-13): задача актуальна, не сделана, но описание частично устарело.",
			"routeClassifiedEmailInternal нет; classification в схеме всё ещё literal rate_confirmation; T4-классификатор смержен, но не подключён.",
		]);
		expect(brief.answer).toEqual({
			to: AnswerTo.Question,
			questionId: 6,
			next: "rework",
		});
		expect(brief.later?.id).toBe("backlog");
		expect(ids(brief.more)).toEqual(["accept", "stop", "cancel"]);
	});

	it("warns that accept closes the task with the question unanswered", () => {
		const accept = decisionBrief(TPOPS8).more[0];

		expect(accept?.consequence).toBe(
			"задача закрывается как готовая — открытый вопрос агента останется без ответа",
		);
		expect(accept?.confirm).toBe(true);
	});

	it("puts a blocking question first, even over the stop of a parked task", () => {
		const blocking = { ...TPOPS8_QUESTION, id: 9, blocking: true, askedAt: 5 };
		const brief = decisionBrief({
			...TP7,
			questions: [TPOPS8_QUESTION, blocking],
		});

		expect(brief.kind).toBe(BriefKind.Question);
		expect(brief.answer).toEqual({
			to: AnswerTo.Question,
			questionId: 9,
			next: null,
		});
		expect(brief.happened).toEqual([
			"Агенту нужен ваш ответ, чтобы продолжить.",
		]);
		expect(ids(brief.more)).not.toContain("answer");
	});

	it("reads a parked outage as nothing to decide (TP-7)", () => {
		const brief = decisionBrief({ ...TP7, retry: { attempt: 2, max: 3 } });

		expect(brief.kind).toBe(BriefKind.Outage);
		expect(brief.label).toBe("Gaffer повторяет сам");
		expect(brief.question).toMatch(
			/^AI-ревью: сбой связи.*решать ничего не нужно\.$/,
		);
		expect(ids(brief.options)).toEqual(["aiRetry", "toReview"]);
		expect(brief.options[1]?.label).toBe("Проверю сам, без AI");
		expect(brief.recommendedId).toBe("aiRetry");
		expect(brief.later).toBeNull();
		expect(brief.retry).toEqual({ attempt: 2, max: 3 });
		expect(brief.folded.reason).toBe(TP7.reason);
	});

	it("keeps the agent's own words of a parked ask and answers through the answer action", () => {
		const brief = decisionBrief({ ...TP7, reason: "Нужен токен Stripe?" });

		expect(brief.question).toBe("Нужен токен Stripe?");
		expect(brief.answer).toEqual({ to: AnswerTo.Effect, effect: "answer" });
		expect(ids(brief.more)).not.toContain("answer");
	});

	it("asks to take the result of an attention stage with its real actions", () => {
		const brief = decisionBrief({ ...TPOPS8, questions: [] });

		expect(brief.kind).toBe(BriefKind.Result);
		expect(brief.question).toBe("Принять результат?");
		expect(ids(brief.options)).toEqual(["accept"]);
		expect(brief.options[0]?.confirm).toBe(false);
		expect(brief.answer).toEqual({ to: AnswerTo.Effect, effect: "rework" });
		expect(ids(brief.more)).toEqual(["stop", "cancel"]);
	});

	it("never shows more than three options; the rest are under more", () => {
		const many = ["approve", "rebuild", "retry", "investigate"].map((effect) =>
			action(effect),
		);
		const brief = decisionBrief({
			...TPOPS8,
			questions: [],
			actions: [...many, ...OPS_CHECK.slice(2)],
		});

		expect(ids(brief.options)).toEqual(["approve", "rebuild", "retry"]);
		expect(ids(brief.more)).toEqual(["investigate", "stop", "cancel"]);
		expect(brief.freeText).toBe(false);
		expect(brief.options[0]?.confirm).toBe(true);
	});

	it("offers the agent's own options with the recommended one picked (ADR 0068)", () => {
		const brief = decisionBrief({
			...TPOPS8,
			questions: [
				{
					...TPOPS8_QUESTION,
					context: "Задача актуальна. Описание устарело. Готово в main: RC.",
					options: [
						{
							label: "Расширить TRA-413 mail_triage",
							consequence: "один путь приёма",
						},
						{
							label: "Новый routeClassifiedEmailInternal",
							consequence: "как в спецификации",
						},
					],
					recommended: 0,
					why: "меньше дублирования",
				},
			],
		});

		expect(ids(brief.options)).toEqual(["choice-0", "choice-1"]);
		expect(brief.recommendedId).toBe("choice-0");
		expect(brief.why).toBe("меньше дублирования");
		expect(brief.happened).toEqual(["Задача актуальна.", "Описание устарело."]);
		expect(brief.freeText).toBe(true);
	});
});
