import { describe, expect, it } from "vitest";
import { SyncPhase } from "../sync/part.js";
import { Phase } from "../triage/types.js";
import {
	acceptBlocked,
	decidedLine,
	inboxSyncLine,
	startedItems,
} from "./inbox.js";
import { triageLine, triageRunning } from "./triage.js";
import { previewBlocked, previewText } from "./triage-preview.js";

const NOW = Date.parse("2026-11-20T12:00:00Z");
const item = (
	identifier: string,
	stateType: string,
	project: { id: string; prefix: string } | null,
) => ({
	identifier,
	stateType,
	project,
});
const TP = { id: "p1", prefix: "TP" };

describe("the Inbox", () => {
	it("says when Linear was read, or why not", () => {
		expect(inboxSyncLine(null, false, NOW)).toBe(
			"Linear: ещё не синхронизирован",
		);
		expect(inboxSyncLine(null, true, NOW)).toBe("Linear: синхронизирую…");
		expect(
			inboxSyncLine(
				{ at: NOW - 30_000, counts: { created: 3, pending: 7 }, failure: null },
				false,
				NOW,
			),
		).toBe("Linear: just now, новых 3");
		expect(
			inboxSyncLine(
				{ at: NOW, counts: null, failure: { message: "нет ключа" } },
				false,
				NOW,
			),
		).toBe("Linear: нет ключа");
	});

	it("takes the started ones and refuses those with no project to go to", () => {
		const items = [
			item("TRA-1", "started", TP),
			item("TRA-2", "backlog", null),
			item("TRA-3", "started", null),
		];

		expect(startedItems(items).map((entry) => entry.identifier)).toEqual([
			"TRA-1",
			"TRA-3",
		]);
		expect(acceptBlocked([], null)).toBe("ничего не выбрано");
		expect(acceptBlocked(items, null)).toContain("TRA-2, TRA-3");
		expect(acceptBlocked(items, "p9")).toBeNull();
		expect(acceptBlocked([items[0] ?? item("x", "", null)], null)).toBeNull();
	});

	it("tells what a decision did", () => {
		expect(
			decidedLine({
				accepted: [{ key: "TP-4" }],
				dismissed: ["TRA-2"],
				failed: [{ message: "уже решается" }],
			}),
		).toBe("в бэклоге: TP-4; не нужно: 1; не вышло: уже решается");
	});
});

describe("the Linear part of the triage line", () => {
	const run = (
		linear: {
			phase: SyncPhase;
			note: string | null;
			created: number;
			pending?: number;
		},
		phase = Phase.Done,
	) => ({
		phase,
		error: null,
		total: 0,
		checked: 0,
		stale: false,
		proposals: [],
		hermes: null,
		linear,
	});

	it("goes while Linear goes, then counts the new suggestions or says why it was left out", () => {
		const going = run({ phase: SyncPhase.Running, note: null, created: 0 });

		expect(triageRunning(going)).toBe(true);
		expect(triageLine(going)).toBe(
			"Ищу незаконченное: треды готовы, Linear — идёт…",
		);
		expect(
			triageLine(
				run({ phase: SyncPhase.Done, note: null, created: 3, pending: 12 }),
			),
		).toBe("Найдено: 0 в Gaffer, Linear: 12 ждут (3 новых)");
		expect(
			triageLine(
				run({ phase: SyncPhase.Skipped, note: "нет ключа", created: 0 }),
			),
		).toBe("Найдено: 0 в Gaffer. Linear пропущен: нет ключа");
	});

	it("lets the run start with Linear alone and says what it will do", () => {
		const preview = {
			total: 0,
			inGaffer: 0,
			outside: 0,
			unchanged: 0,
			cheap: null,
			strong: null,
			maxProposals: 15,
			hermes: false,
			linear: true,
			busy: false,
			problem: "нет модели",
		};

		expect(previewBlocked(preview)).toBe(false);
		expect(previewBlocked({ ...preview, linear: false })).toBe(true);
		expect(previewText(preview)).toContain("И Linear:");
	});
});
