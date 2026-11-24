import { describe, expect, it, vi } from "vitest";
import {
	type BulkPick,
	firstChoices,
	picksOf,
	settle,
	shownOf,
} from "../../app/attention/bulk.js";
import { runBulk } from "../../app/attention/bulk-run.js";
import { type Loaded, loadAccept } from "../../app/attention/load.js";
import { stageEffect } from "../../app/detail/banner/submit-decision.js";
import type { TaskActions } from "../../app/detail/task-actions/index.js";
import { Tone } from "../../src/board/ui.js";
import {
	KANBAN_PARKED,
	KANBAN_REVIEW,
	ownerBrief,
	TPG2,
	TPG3,
	TPG4,
} from "../../src/ui/accept-fixtures.js";
import { action } from "../../src/ui/decision-fixtures.js";
import {
	AcceptLook,
	type AcceptResult,
	lookOf,
	RUNS_DETACHED,
	recommends,
	summaryLine,
} from "../../src/ui/index.js";
import { acceptWorld, LAYOUT, type SimTask } from "./acceptall-world.js";

// The success toasts of the task actions: the host provides sonner, the sim does not.
vi.mock("sonner", () => ({
	toast: Object.assign(() => 0, { success: () => 0, dismiss: () => 0 }),
}));

const investigate = (question: string, label: string) =>
	ownerBrief(question, [
		{
			label,
			outcome: "Отдельный агент напишет отчёт.",
			action: "investigate",
			message: "",
		},
		{
			label: "Пересобрать",
			outcome: "Новый раунд.",
			action: "rebuild",
			message: "",
		},
	]);

const TASKS: SimTask[] = [
	{ key: "TPG-2", stage: "review", actions: KANBAN_REVIEW, brief: TPG2 },
	{ key: "TPG-3", stage: "needs_human", actions: KANBAN_PARKED, brief: TPG3 },
	{ key: "TPG-4", stage: "needs_human", actions: KANBAN_PARKED, brief: TPG4 },
	{
		key: "TPG-5",
		stage: "needs_human",
		actions: KANBAN_PARKED,
		brief: investigate(
			"Что делать с упавшей проверкой?",
			"Разобраться в причине",
		),
	},
	{
		key: "TPG-6",
		stage: "needs_human",
		actions: KANBAN_PARKED,
		brief: investigate(
			"Как поступить с упавшей проверкой?",
			"Найти причину сбоя",
		),
	},
	// Approve merges: the owner looks at it himself.
	{
		key: "TPG-8",
		stage: "review",
		actions: KANBAN_REVIEW,
		brief: { ...TPG2, recommended: 1 },
	},
	// A rework the server refuses: the task moved on while the panel was open.
	{
		key: "TPG-9",
		stage: "review",
		actions: KANBAN_REVIEW,
		brief: ownerBrief("Доработать?", [
			{
				label: "Доработать",
				outcome: "Агент доделает.",
				action: "rework",
				message: "Добавь тесты.",
			},
			{
				label: "Принять",
				outcome: "В основную.",
				action: "approve",
				message: "",
			},
		]),
	},
	// The brief offers an action the stage no longer has: only the task panel can answer.
	{
		key: "TPG-10",
		stage: "review",
		actions: KANBAN_REVIEW,
		brief: ownerBrief("Ветка уже в основной?", [
			{
				label: "Отметить как слитую",
				outcome: "Задача закроется.",
				action: "markMerged",
				message: "",
			},
			{
				label: "Пересобрать",
				outcome: "Новый раунд.",
				action: "rebuild",
				message: "",
			},
		]),
	},
];

// The panel as use-accept.ts holds it, on the world's RPC and board.
const openPanel = async (world: ReturnType<typeof acceptWorld>) => {
	const all = await Promise.all(
		world.rows
			.filter(recommends)
			.map((row) => loadAccept(world.rpc, world.board, LAYOUT, row)),
	);
	const loaded = all.filter((item): item is Loaded => item !== null);
	let choices = firstChoices(loaded);
	let results: Readonly<Record<string, AcceptResult>> = {};
	const progress: string[] = [];
	const shown = () => shownOf(loaded, results);
	const run = (picks: readonly BulkPick[], rows: number) =>
		runBulk(
			picks,
			rows,
			(key, result) => {
				results = { ...results, [key]: result };
				choices = settle(choices, key, result);
			},
			(done, total) => progress.push(`${done}/${total}`),
		);

	return {
		loaded,
		shown,
		progress,
		choices: () => choices,
		result: (key: string) => results[key],
		pick: (key: string, next: { checked?: boolean; index?: number }) => {
			const now = choices[key];

			if (now) {
				choices = { ...choices, [key]: { ...now, ...next } };
			}
		},
		apply: () => run(picksOf(shown(), choices), shown().length),
		retry: (key: string) => {
			const item = shown().find((each) => each.row.key === key);
			const index = choices[key]?.index ?? 0;

			return run(item ? [{ loaded: item, index }] : [], 1);
		},
	};
};

const keysOf = (items: readonly Loaded[]) => items.map((item) => item.row.key);
const methodsOf = (world: ReturnType<typeof acceptWorld>) =>
	world.calls
		.filter((call) => call.method !== "task" && call.method !== "questionList")
		.map((call) => `${call.method} ${JSON.stringify(call.input)}`);

const STARTING =
	"Gaffer: the investigation is starting; its thread will appear on the task shortly";
const MOVED = "Gaffer: Rework is not allowed in merging";

describe("«Принять все рекомендации» over the live TPG board", () => {
	it("opens: every briefed task one row, the rework and the investigations ticked, the rest to look at", async () => {
		const panel = await openPanel(acceptWorld(TASKS));
		const look = Object.fromEntries(
			panel.loaded.map((item) => [
				item.row.key,
				lookOf(item.row, item.row.recommended),
			]),
		);

		expect(keysOf(panel.loaded)).toEqual(TASKS.map((task) => task.key));
		expect(look).toEqual({
			"TPG-2": null,
			"TPG-3": AcceptLook.Confirm,
			"TPG-4": null,
			"TPG-5": null,
			"TPG-6": null,
			"TPG-8": AcceptLook.Confirm,
			"TPG-9": null,
			"TPG-10": AcceptLook.Open,
		});
		expect(
			Object.entries(panel.choices())
				.filter(([, choice]) => choice.checked)
				.map(([key]) => key),
		).toEqual(["TPG-2", "TPG-4", "TPG-5", "TPG-6", "TPG-9"]);
	});

	it("applies the ticked rows with no input refused: rework with the option's words, investigations, one refusal in Russian", async () => {
		const world = acceptWorld(TASKS);
		const panel = await openPanel(world);

		world.refusals.set("investigate TPG-6", STARTING);
		world.refusals.set("requestChanges TPG-9", MOVED);

		const counts = await panel.apply();

		expect(methodsOf(world)).toEqual([
			`requestChanges {"key":"TPG-2","comment":"Доработать недостающие проверки: Вы пишете агенту, что добавить: тесты сбоев отправки и итоговой проверки получателей; стенд всё равно недоступен."}`,
			`investigate {"key":"TPG-4"}`,
			`investigate {"key":"TPG-5"}`,
			`investigate {"key":"TPG-6"}`,
			`requestChanges {"key":"TPG-9","comment":"Добавь тесты."}`,
		]);
		expect(summaryLine(counts)).toBe("Применено 4, не удалось 1, пропущено 3");
		expect(panel.progress).toEqual(["0/5", "1/5", "2/5", "3/5", "4/5", "5/5"]);
		expect(keysOf(panel.shown())).toEqual([
			"TPG-3",
			"TPG-8",
			"TPG-9",
			"TPG-10",
		]);
		expect(panel.result("TPG-9")).toEqual({
			state: "refused",
			reason: "Это действие сейчас недоступно: задача уже в другом состоянии.",
			raw: MOVED,
		});
		expect(panel.choices()["TPG-9"]?.checked).toBe(false);
		expect(world.marked).toEqual(["TPG-2", "TPG-4", "TPG-5", "TPG-6", "TPG-9"]);
	});

	it("never sends what the task panel alone runs, even ticked, and counts it skipped", async () => {
		const world = acceptWorld(TASKS);
		const panel = await openPanel(world);

		panel.pick("TPG-10", { checked: true });

		const counts = await panel.apply();

		expect(methodsOf(world).some((call) => call.includes("TPG-10"))).toBe(
			false,
		);
		expect(counts.skipped).toBe(3);
	});

	it("runs a look-yourself row once the owner ticks it, and another option picked under «Изменить»", async () => {
		const world = acceptWorld(TASKS);
		const panel = await openPanel(world);

		for (const key of ["TPG-2", "TPG-4", "TPG-5", "TPG-6", "TPG-9"]) {
			panel.pick(key, { checked: false });
		}

		panel.pick("TPG-8", { checked: true });
		panel.pick("TPG-4", { checked: true, index: 1 });

		const counts = await panel.apply();

		expect(methodsOf(world)).toEqual([
			`markMerged {"key":"TPG-4","version":3,"force":false}`,
			`approve {"key":"TPG-8"}`,
		]);
		expect(summaryLine(counts)).toBe("Применено 2, не удалось 0, пропущено 6");
	});

	it("retries a refused row alone, and a second press after the run sends nothing again", async () => {
		const world = acceptWorld(TASKS);
		const panel = await openPanel(world);

		world.refusals.set("requestChanges TPG-9", MOVED);
		await panel.apply();

		const sent = methodsOf(world).length;
		const again = await panel.apply();

		expect(methodsOf(world)).toHaveLength(sent);
		expect(again).toEqual({ applied: 0, failed: 0, skipped: 4 });

		const retried = await panel.retry("TPG-9");

		expect(summaryLine(retried)).toBe("Применено 1, не удалось 0, пропущено 0");
		expect(methodsOf(world).at(-1)).toBe(
			`requestChanges {"key":"TPG-9","comment":"Добавь тесты."}`,
		);
		expect(keysOf(panel.shown())).toEqual(["TPG-3", "TPG-8", "TPG-10"]);
	});

	it("says a lost Gaffer in Russian and keeps the row for «Повторить»", async () => {
		const world = acceptWorld(TASKS.slice(0, 1));
		const panel = await openPanel(world);

		world.refusals.set("requestChanges TPG-2", "Failed to fetch");

		const counts = await panel.apply();

		expect(counts).toEqual({ applied: 0, failed: 1, skipped: 0 });
		expect(panel.result("TPG-2")).toMatchObject({
			reason: "Gaffer не ответил. Проверьте, что плагин запущен, и повторите.",
		});
		expect(keysOf(panel.shown())).toEqual(["TPG-2"]);
	});
});

describe("the bulk runs a built-in action the way the task panel does", () => {
	it("routes every action on RUNS_DETACHED to its own board control, never to runAction", async () => {
		const used: string[] = [];
		const record = (name: string) => async (): Promise<string | null> => {
			used.push(name);

			return null;
		};
		const actions: TaskActions = {
			approve: async () => {
				used.push("approve");
			},
			requestChanges: record("requestChanges"),
			revert: record("revert"),
			adopt: record("adopt"),
			comment: record("comment"),
			retry: record("retry"),
			continueBudget: record("continueBudget"),
			resolveConflicts: record("resolveConflicts"),
			rebuild: record("rebuild"),
			cancel: record("cancel"),
			markMerged: record("markMerged"),
			editDescription: record("editDescription"),
			update: record("update"),
			stop: record("stop"),
			investigate: record("investigate"),
			runAction: record("runAction"),
			danger: {
				onRelease: record("danger"),
				onSetStatus: record("danger"),
				onDelete: record("danger"),
			},
		};

		for (const effect of RUNS_DETACHED) {
			await stageEffect(actions, [
				action(effect, { builtIn: true, tone: Tone.Secondary }),
			])(effect, "x");
		}

		expect(used).toHaveLength(RUNS_DETACHED.size);
		expect(used).not.toContain("runAction");
	});
});
