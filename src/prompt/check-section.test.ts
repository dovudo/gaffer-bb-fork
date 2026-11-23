import { describe, expect, it } from "vitest";
import { checkSectionOf } from "./check-section.js";

describe("checkSectionOf", () => {
	it("reads the task's «Проверка» section up to the next heading", () => {
		expect(
			checkSectionOf(
				"Сделать отчёт.\n\n## Проверка\n1. Открыть /reports\n2. Увидеть отчёт\n\n## Заметки\nничего",
			),
		).toBe("1. Открыть /reports\n2. Увидеть отчёт");
		expect(checkSectionOf("**Проверка:**\nоткрыть лог")).toBe("открыть лог");
	});

	it("is null without one, or with an empty one", () => {
		expect(checkSectionOf("Сделать отчёт.")).toBeNull();
		expect(checkSectionOf("## Проверка\n\n## Дальше")).toBeNull();
	});
});
