import { describe, expect, it } from "vitest";
import { CheckKind, Priority } from "../contract/index.js";
import { HermesPhase } from "../hermes/triage-types.js";
import { briefInput } from "../intake/fixtures.js";
import { Phase } from "../triage/types.js";
import { acceptsEnter, criteriaLines, gateLines } from "./proposal.js";
import { triageLine, triageRunning } from "./triage.js";
import {
	previewBlocked,
	previewText,
	TRIAGE_BUTTON,
} from "./triage-preview.js";

const hermes = (
	phase: HermesPhase,
	over: { note?: string; waiting?: number; working?: number } = {},
) => ({ phase, note: null, waiting: 3, working: 1, ...over });

const run = (
	over: Partial<Parameters<typeof triageLine>[0] & object> = {},
) => ({
	phase: Phase.Triage,
	error: null,
	total: 30,
	checked: 12,
	stale: false,
	proposals: [],
	hermes: null,
	...over,
});

describe("the header line", () => {
	it("shows both halves while the run goes", () => {
		expect(triageLine(null)).toBeNull();
		expect(triageLine(run({ hermes: hermes(HermesPhase.Running) }))).toBe(
			"Ищу незаконченное: треды 12/30, Hermes — идёт…",
		);
		expect(triageLine(run())).toBe("Ищу незаконченное: треды 12/30");
		expect(
			triageLine(
				run({ phase: Phase.Proposals, hermes: hermes(HermesPhase.Done) }),
			),
		).toBe("Ищу незаконченное: треды — пишу предложения…, Hermes готов");
		expect(
			triageLine(
				run({ phase: Phase.Done, hermes: hermes(HermesPhase.Running) }),
			),
		).toBe("Ищу незаконченное: треды готовы, Hermes — идёт…");
		expect(triageLine(run({ phase: Phase.Models }))).toBe(
			"Ищу незаконченное: треды — начинаю…",
		);
	});

	it("says what was found once both halves are over", () => {
		const proposals = [
			{ status: "pending" },
			{ status: "pending" },
			{ status: "accepted" },
		];

		expect(
			triageLine(
				run({ phase: Phase.Done, proposals, hermes: hermes(HermesPhase.Done) }),
			),
		).toBe("Найдено: 3 в Gaffer, 4 в Hermes");
		expect(triageLine(run({ phase: Phase.Done }))).toBe("Найдено: 0 в Gaffer");
		expect(
			triageLine(
				run({
					phase: Phase.Done,
					hermes: hermes(HermesPhase.Skipped, {
						note: "Плагин Hermes старой версии.",
					}),
				}),
			),
		).toBe(
			"Найдено: 0 в Gaffer. Hermes пропущен: Плагин Hermes старой версии.",
		);
		expect(
			triageLine(
				run({
					phase: Phase.Failed,
					hermes: hermes(HermesPhase.Failed, { note: "Hermes: занят" }),
				}),
			),
		).toBe("Найдено: в Gaffer — ошибка, см. сводку. Hermes: Hermes: занят");
		expect(triageLine(run({ stale: true }))).toContain("прерван");
	});

	it("polls while either half goes", () => {
		expect(triageRunning(run())).toBe(true);
		expect(triageRunning(run({ phase: Phase.Done }))).toBe(false);
		expect(
			triageRunning(
				run({ phase: Phase.Done, hermes: hermes(HermesPhase.Running) }),
			),
		).toBe(true);
		expect(triageRunning(run({ stale: true }))).toBe(false);
		expect(triageRunning(null)).toBe(false);
	});
});

const preview = {
	total: 30,
	inGaffer: 5,
	outside: 25,
	unchanged: 0,
	cheap: "claude-code/claude-haiku-5-5",
	strong: "claude-code/claude-opus-5-5",
	maxProposals: 15,
	hermes: false,
};

describe("the confirmation sentence", () => {
	it("says what will run", () => {
		expect(previewText(preview)).toBe(
			"Проверю 30 тредов (5 уже в Gaffer, 25 вне его); дешёвая модель: claude-code/claude-haiku-5-5, сильная для незаконченных: claude-code/claude-opus-5-5, не больше 15 предложений.",
		);
		expect(previewText({ ...preview, hermes: true })).toContain(
			"И Hermes: его разбор за последние 48 ч",
		);
		expect(
			previewText({ ...preview, total: 21, cheap: null, unchanged: 3 }),
		).toBe(
			"Проверю 21 тред (5 уже в Gaffer, 25 вне его); дешёвая модель: нет доступной, сильная для незаконченных: claude-code/claude-opus-5-5, не больше 15 предложений. 3 без изменений с прошлой проверки пропущу.",
		);
		expect(previewText({ ...preview, total: 3 })).toContain("Проверю 3 треда");
		expect(previewText({ ...preview, total: 12 })).toContain(
			"Проверю 12 тредов",
		);
		expect(TRIAGE_BUTTON).toBe("Найти незаконченное");
	});

	it("lets Hermes run without threads or models, never beside another run", () => {
		const open = { ...preview, busy: false, problem: null };

		expect(previewBlocked(null)).toBe(true);
		expect(previewBlocked(open)).toBe(false);
		expect(previewBlocked({ ...open, total: 0 })).toBe(true);
		expect(previewBlocked({ ...open, total: 0, hermes: true })).toBe(false);
		expect(
			previewBlocked({ ...open, problem: "cheap model: none", hermes: true }),
		).toBe(false);
		expect(
			previewBlocked({
				...open,
				busy: true,
				problem: "a triage is already running",
				hermes: true,
			}),
		).toBe(true);
	});
});

describe("the proposal section", () => {
	it("splits criteria into MUST and WANT and lists gates", () => {
		const brief = briefInput();
		const withWant = {
			...brief,
			contract: {
				...brief.contract,
				criteria: [
					...brief.contract.criteria,
					{
						id: "c3",
						text: "Nice to have",
						priority: Priority.Want,
						check: { kind: CheckKind.Owner, how: "ask" },
					},
				],
			},
		};
		const lines = criteriaLines(withWant);

		expect(lines.must.map((item) => item.id)).toEqual(["c1", "c2"]);
		expect(lines.want.map((item) => item.id)).toEqual(["c3"]);
		expect(gateLines(withWant)).toEqual([
			"send: the first real send to the team",
		]);
	});

	it("Enter on the focused section accepts; Enter in a child or with Shift does not", () => {
		const section = {};

		expect(
			acceptsEnter({ key: "Enter", target: section, currentTarget: section }),
		).toBe(true);
		expect(
			acceptsEnter({ key: "Enter", target: {}, currentTarget: section }),
		).toBe(false);
		expect(
			acceptsEnter({
				key: "Enter",
				target: section,
				currentTarget: section,
				shiftKey: true,
			}),
		).toBe(false);
		expect(
			acceptsEnter({ key: "a", target: section, currentTarget: section }),
		).toBe(false);
	});
});
