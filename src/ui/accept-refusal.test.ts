import { describe, expect, it } from "vitest";
import { acceptRefusal } from "./accept-refusal.js";

const LATIN = /[A-Za-z]{3,}/;

describe("a refusal of «Принять все рекомендации» in plain Russian", () => {
	it.each([
		["Rpc input validation failed", "не хватило данных"],
		["Error: rpc input validation failed", "не хватило данных"],
		["rpc input at $input.comment is not a JSON value", "не хватило данных"],
		["Gaffer: rejected (stale)", "Задача изменилась"],
		["Failed to fetch", "Gaffer не ответил"],
		["Gaffer: Rework is not allowed in merging", "сейчас недоступно"],
		["Gaffer: answer needs a change request", "нужен текст для агента"],
		["Gaffer: accept takes no comment", "не принимает текст"],
		[
			"Gaffer: plan is a built-in action; use the board's buttons or moves",
			"только из панели задачи",
		],
		[
			"Gaffer: the investigation is starting; its thread will appear on the task shortly",
			"Разбор запускается",
		],
		["gaffer paused — merge starts on resume", "на паузе"],
		[
			"approval not picked up yet; it stays recorded",
			"слияние ещё не началось",
		],
		["Something odd happened in the engine", "Gaffer отказал"],
		["", "Не получилось"],
	])("«%s» is said as «…%s…»", (message, words) => {
		const said = acceptRefusal(message);

		expect(said).toContain(words);
		// Product names stay as they are; no other English word reaches the owner.
		expect(said.replace(/Gaffer|Hermes/g, "")).not.toMatch(LATIN);
	});

	it("keeps a refusal already in Russian, as a sentence", () => {
		expect(acceptRefusal("Gaffer: не та стадия")).toBe("Не та стадия.");
		expect(acceptRefusal("Hermes не принял ответ.")).toBe(
			"Hermes не принял ответ.",
		);
	});
});
