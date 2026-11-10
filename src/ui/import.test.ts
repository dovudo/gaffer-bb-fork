import { describe, expect, it } from "vitest";
import { HealthState } from "../board/ui.js";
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

	it("does not pick a project that is archived or whose bb project is gone", () => {
		const rows = importRows(
			[
				proposal("thr_a", "продолжить", "OLD"),
				proposal("thr_b", "продолжить", "DEAD"),
				proposal("thr_c", "продолжить", "OK"),
			],
			[
				{ id: "o", prefix: "OLD", archived: true },
				{
					id: "d",
					prefix: "DEAD",
					health: { state: HealthState.BbMissing, detail: null },
				},
				{
					id: "k",
					prefix: "OK",
					health: { state: HealthState.Ok, detail: null },
				},
			],
		);

		expect(rows.map((row) => [row.tracker, row.checked])).toEqual([
			["", false],
			["", false],
			["k", true],
		]);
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
			error: "Tick at least one proposal",
		});
		expect(applyItems([{ ...row, checked: true }])).toEqual({
			error: 'Pick a project for "T thr_a"',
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
		).toBe("codex/m · given 3 · tokens: no data");
		expect(stageLine(null)).toBe("—");
		expect(startLabel(2)).toBe("Start selected (2 agents will start)");
	});
});
