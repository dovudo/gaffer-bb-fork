import { describe, expect, it } from "vitest";
import { applyItems, importRows, stageLine, startLabel } from "./import.js";

const proposal = (id: string, решение: string, проект: string | null) => ({
	id,
	решение,
	проект,
	заголовок: `T ${id}`,
	описание: "D",
	поток: "код",
});

describe("import rows", () => {
	const trackers = [
		{ id: "all", prefix: "ALL" },
		{ id: "p1", prefix: "GDM2" },
	];

	it("checks only continue proposals with a known project", () => {
		const rows = importRows(
			[
				proposal("thr_a", "продолжить", "GDM2"),
				proposal("thr_b", "закрыть", "GDM2"),
				proposal("thr_c", "продолжить", "NOPE"),
				proposal("thr_d", "продолжить", "ALL"),
			],
			trackers,
		);

		expect(rows.map((row) => [row.threadId, row.checked, row.tracker])).toEqual(
			[
				["thr_a", true, "p1"],
				["thr_b", false, "p1"],
				["thr_c", false, ""],
				["thr_d", false, ""],
			],
		);
	});

	it("refuses an empty choice and a row without a project", () => {
		const [row] = importRows(
			[proposal("thr_a", "продолжить", "NOPE")],
			trackers,
		);

		if (!row) {
			throw new Error("no row");
		}

		expect(applyItems([row])).toEqual({
			error: "Отметьте хотя бы одно предложение",
		});
		expect(applyItems([{ ...row, checked: true }])).toEqual({
			error: "Выберите проект для «T thr_a»",
		});
		expect(applyItems([{ ...row, checked: true, tracker: "p1" }])).toEqual({
			items: [
				{
					threadId: "thr_a",
					tracker: "p1",
					title: "T thr_a",
					description: "D",
					flow: "код",
				},
			],
		});
	});

	it("names the model, the count and the tokens when known", () => {
		expect(
			stageLine({ provider: "codex", model: "m", tokens: null, given: 3 }),
		).toBe("codex/m · дано 3 · токены: нет данных");
		expect(stageLine(null)).toBe("—");
		expect(startLabel(2)).toBe("Запустить выбранные (запустится агентов: 2)");
	});
});
