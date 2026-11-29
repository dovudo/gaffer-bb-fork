import { describe, expect, it, vi } from "vitest";
import { picksOf, splitItems } from "../../app/attention/bulk.js";
import { runBulk } from "../../app/attention/bulk-run.js";
import { loadAll } from "../../app/attention/load.js";
import type { AcceptItem } from "../../app/attention/types.js";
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
	countdown,
	type Every,
	RUNS_DETACHED,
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
	// A rework with the brief's own text, which the server refuses: the task moved on while the dialog was open.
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

// A timer the test drives: `tick()` is one second.
const manualTimer = () => {
	let tick: () => void = () => undefined;
	const every: Every = (next) => {
		tick = next;

		return () => undefined;
	};

	return { every, tick: () => tick() };
};

// The dialog as use-accept.ts holds it, on the world's RPC and board: «Да, применить» arms the countdown, its end
// runs every task the guard lets through.
const openDialog = async (world: ReturnType<typeof acceptWorld>) => {
	const items = await loadAll(world.rpc, world.board, LAYOUT, world.rows);
	const results: Record<string, AcceptResult> = {};
	const progress: string[] = [];
	const timer = manualTimer();
	const run = (picks: ReturnType<typeof picksOf>, shown: number) =>
		runBulk(
			picks,
			shown,
			(key, result) => {
				results[key] = result;
			},
			(done, total) => progress.push(`${done}/${total}`),
		);
	let ran: ReturnType<typeof run> | null = null;

	return {
		items,
		progress,
		timer,
		result: (key: string) => results[key],
		confirm: () =>
			countdown(
				5,
				() => undefined,
				() => {
					ran = run(picksOf(items), items.length);
				},
				timer.every,
			),
		ran: () => ran,
		retry: (item: AcceptItem) =>
			run([{ loaded: item, index: item.row.recommended }], 1),
	};
};

const keysOf = (items: readonly AcceptItem[]) =>
	items.map((item) => item.row.key);
const actionsSent = (world: ReturnType<typeof acceptWorld>) =>
	world.calls
		.filter((call) => call.method !== "task" && call.method !== "questionList")
		.map((call) => `${call.method} ${JSON.stringify(call.input)}`);

const applyAll = async (dialog: Awaited<ReturnType<typeof openDialog>>) => {
	dialog.confirm();

	for (let second = 0; second < 5; second++) {
		dialog.timer.tick();
	}

	const counts = await dialog.ran();

	if (!counts) {
		throw new Error("the countdown did not run");
	}

	return counts;
};

const STARTING =
	"Gaffer: the investigation is starting; its thread will appear on the task shortly";
const MOVED = "Gaffer: Rework is not allowed in merging";

describe("«Принять все рекомендации» over the live TPG board (ADR 0090)", () => {
	it("opens: the investigations and the rework with the brief's text run, the rest is held with its reason", async () => {
		const dialog = await openDialog(acceptWorld(TASKS));
		const { ready, held } = splitItems(dialog.items);

		expect(keysOf(ready)).toEqual(["TPG-4", "TPG-5", "TPG-6", "TPG-9"]);
		expect(
			Object.fromEntries(held.map((item) => [item.row.key, item.hold])),
		).toEqual({
			"TPG-2": AcceptLook.Text,
			"TPG-3": AcceptLook.Confirm,
			"TPG-8": AcceptLook.Merge,
			"TPG-10": AcceptLook.Open,
		});
	});

	it("applies the guarded tasks after the countdown, one by one, a refusal in Russian", async () => {
		const world = acceptWorld(TASKS);
		const dialog = await openDialog(world);

		world.refusals.set("investigate TPG-6", STARTING);
		world.refusals.set("requestChanges TPG-9", MOVED);

		const counts = await applyAll(dialog);

		expect(actionsSent(world)).toEqual([
			`investigate {"key":"TPG-4"}`,
			`investigate {"key":"TPG-5"}`,
			`investigate {"key":"TPG-6"}`,
			`requestChanges {"key":"TPG-9","comment":"Добавь тесты."}`,
		]);
		expect(summaryLine(counts)).toBe("Применено 3, не удалось 1, пропущено 4");
		expect(dialog.progress).toEqual(["0/4", "1/4", "2/4", "3/4", "4/4"]);
		expect(dialog.result("TPG-9")).toEqual({
			state: "refused",
			reason: "Это действие сейчас недоступно: задача уже в другом состоянии.",
			raw: MOVED,
		});
		expect(world.marked).toEqual(["TPG-4", "TPG-5", "TPG-6", "TPG-9"]);
	});

	it("applies nothing when «Отменить» stops the countdown", async () => {
		const world = acceptWorld(TASKS);
		const dialog = await openDialog(world);
		const stop = dialog.confirm();

		dialog.timer.tick();
		dialog.timer.tick();
		stop();

		for (let second = 0; second < 10; second++) {
			dialog.timer.tick();
		}

		expect(dialog.ran()).toBeNull();
		expect(actionsSent(world)).toEqual([]);
	});

	it("has nothing to apply when every recommendation is held, and sends nothing", async () => {
		const world = acceptWorld(
			TASKS.filter((task) =>
				["TPG-2", "TPG-3", "TPG-8", "TPG-10"].includes(task.key),
			),
		);
		const dialog = await openDialog(world);

		expect(splitItems(dialog.items).ready).toEqual([]);
		expect(picksOf(dialog.items)).toEqual([]);
		expect(await applyAll(dialog)).toEqual({
			applied: 0,
			failed: 0,
			skipped: 4,
		});
		expect(actionsSent(world)).toEqual([]);
	});

	it("lists a task with no recommendation now, or one it could not read, and never runs either", async () => {
		const gone = { ...TASKS[3], key: "TPG-7", stage: "building" };
		const world = acceptWorld([...TASKS.slice(3, 4), gone]);
		const lost = { ...world.rows[0], key: "TPG-404" };
		const items = await loadAll(world.rpc, world.board, LAYOUT, [
			...world.rows,
			lost,
		]);

		expect(items.map((item) => [item.row.key, item.hold])).toEqual([
			["TPG-5", null],
			["TPG-7", AcceptLook.None],
			["TPG-404", AcceptLook.Unread],
		]);
		expect(picksOf(items).map((pick) => pick.loaded.row.key)).toEqual([
			"TPG-5",
		]);
	});

	it("does not run a task that moved to another stop after the dialog opened", async () => {
		const tasks = TASKS.slice(3, 4).map((task) => ({ ...task }));
		const world = acceptWorld(tasks);
		const dialog = await openDialog(world);
		const moved = tasks[0];

		if (moved) {
			moved.brief = ownerBrief("Новый вопрос?", moved.brief.options);
		}

		const counts = await applyAll(dialog);

		expect(counts).toEqual({ applied: 0, failed: 1, skipped: 0 });
		expect(dialog.result("TPG-5")).toMatchObject({
			reason:
				"Задача изменилась после разбора; ничего не применено. Откройте задачу.",
		});
		expect(actionsSent(world)).toEqual([]);
	});

	it("retries a refused task alone and says a lost Gaffer in Russian", async () => {
		const world = acceptWorld(TASKS.filter((task) => task.key === "TPG-9"));
		const dialog = await openDialog(world);

		world.refusals.set("requestChanges TPG-9", "Failed to fetch");

		expect(await applyAll(dialog)).toEqual({
			applied: 0,
			failed: 1,
			skipped: 0,
		});
		expect(dialog.result("TPG-9")).toMatchObject({
			reason: "Gaffer не ответил. Проверьте, что плагин запущен, и повторите.",
		});

		const item = dialog.items[0];
		const retried = item && (await dialog.retry(item));

		expect(retried && summaryLine(retried)).toBe(
			"Применено 1, не удалось 0, пропущено 0",
		);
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
