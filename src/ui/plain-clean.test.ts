import { describe, expect, it } from "vitest";
import { plainCleaned } from "./plain-clean.js";

describe("plainCleaned", () => {
	it("drops a file with its lines and keeps the ticket id", () => {
		expect(
			plainCleaned(
				"TRA-534: что делать с заменённой проверкой в routeSummary.test.ts:49-50?",
			),
		).toEqual({
			text: "TRA-534: что делать с заменённой проверкой?",
			cleaned: true,
		});
	});

	it.each([
		["Обновить `config.yaml` и перезапустить?", "Обновить и перезапустить?"],
		["Оставить проверку в src/route/summary.ts:12?", "Оставить проверку?"],
		["Убрать флаг feature_flag_x из настроек?", "Убрать флаг из настроек?"],
		[
			"Перенести вызов route.summary.build (TRA-12)?",
			"Перенести вызов (TRA-12)?",
		],
	])("cleans %j", (text, plain) => {
		expect(plainCleaned(text)).toEqual({ text: plain, cleaned: true });
	});

	it.each([
		"TRA-534: принять результат?",
		"Отправить Hermes предложенное сообщение?",
		"Да, оставить",
	])("leaves plain text alone: %j", (text) => {
		expect(plainCleaned(text)).toEqual({ text, cleaned: false });
	});

	it("keeps text it cannot clean into something readable", () => {
		expect(plainCleaned("`npm test`")).toEqual({
			text: "`npm test`",
			cleaned: false,
		});
	});
});
