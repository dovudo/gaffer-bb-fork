import { afterEach, describe, expect, it, vi } from "vitest";
import { submitBrief } from "../../src/briefer/index.js";
import { WINDOW_MS } from "../../src/notify/index.js";
import { WrongChoice } from "../../src/rules/index.js";
import { RuleOutcomeKind, ruleOutcomeOf } from "../../src/store/index.js";
import type { E2e } from "./e2e-world.js";
import { V5 } from "./e2e-world.js";
import { type QueueWorld, queueWorld } from "./queue-world.js";

// The owner's rules over the engine (ADR 0077): the owner answers a stop and saves a rule; the same kind of stop
// on another task is decided by the rule, said in one comment, with no toast, chime or push; an option on the
// hard list is never taken; the same rule does not decide the same stop of a task twice in a row; two
// «Это было неверно» turn the rule off.
vi.setConfig({ testTimeout: 120_000 });

const REASON = "the agent asks which port the mail service listens on";
const RULE =
	"Когда агент спрашивает, какой порт слушает служба почты, — отвечать: 8080.";

let current: QueueWorld | undefined;

afterEach(() => {
	current?.w.cleanup();
	current = undefined;
});

// The stages of the status messages (toast and chime) the engine publishes, per task key.
const record = (w: E2e) => {
	const statuses: string[] = [];

	w.v.engine.publish = (channel, payload) => {
		if (
			channel === "gaffer-task-status" &&
			typeof payload === "object" &&
			payload !== null
		) {
			statuses.push(JSON.stringify(payload));
		}
	};

	return statuses;
};

const open = async () => {
	current = await queueWorld({ flow: V5, rules: true });

	return { x: current, statuses: record(current.w) };
};

const stop = async (x: QueueWorld, key: string) => {
	x.w.v.fake.enter(x.w.coreOf(key).id, "needs_human");
	x.w.coreOf(key).data.reason = REASON;
	await x.w.settle();
};

// The brief of the task's current stop, handed over through the briefer's own tool; `applied` names the rule.
const brief = async (
	x: QueueWorld,
	key: string,
	applied: { id: number; option: number } | null,
) => {
	const { w } = x;
	const task = w.taskOf(key);
	const counter = w.coreOf(key).counter;
	const detail = await w.board.task({ key });
	const threadId = `brief-${key}-${counter}`;
	const rules = w.store.rulesFor(task.projectId).map((rule) => rule.id);

	w.store.queueBrief(task.id, counter);
	w.store.startBrief(task.id, counter, w.world.now);
	w.store.armBrief(
		task.id,
		counter,
		JSON.stringify({
			actions: detail.actions.map((item) => ({
				effect: item.effect,
				takesText: item.needsComment,
			})),
			rules,
		}),
		null,
	);
	w.store.setBriefThread(task.id, counter, threadId, "model");

	const handed = submitBrief(w.store, threadId, {
		goal: "Служба почты должна принимать письма.",
		now: "Агент спрашивает, какой порт слушает служба почты.",
		question: "Какой порт выбрать?",
		options: [
			{
				label: "Ответить: порт 8080",
				outcome: "Агент продолжит с портом 8080.",
				action: "answer",
				message: "Use port 8080 for the mail service and finish the task.",
			},
			{
				label: "Отметить слитой",
				outcome: "Задача закроется без проверки.",
				action: "markMerged",
				message: "",
			},
		],
		recommended: 0,
		why: "Порт 8080 уже выбран для этой службы.",
		rule: RULE,
		appliedRule: applied
			? { ...applied, why: "Агент снова спрашивает про порт службы почты." }
			: null,
	});

	expect(handed).toMatchObject({ ok: true });
	await w.settle();
};

const outcomeOf = (x: QueueWorld, key: string) =>
	ruleOutcomeOf(x.w.store.getBrief(x.w.taskOf(key).id)?.ruleOutcome ?? null)
		?.kind;

const announced = (x: QueueWorld, statuses: string[], key: string) => ({
	toast: statuses.some(
		(item) => item.includes(`"${key}"`) && item.includes("needs_human"),
	),
	push: x.w.pushed.some((message) => JSON.stringify(message).includes(key)),
});

// The owner's answer on the card (option 0: answer with its message), then «Сохранить правило» for all projects.
const ownerAnswersAndSaves = async (x: QueueWorld, key: string) => {
	const detail = await x.w.board.task({ key });

	await x.w.board.runAction({
		key,
		version: detail.task.version,
		effect: "answer",
		comment: "Use port 8080 for the mail service and finish the task.",
	});
	await x.w.settle();

	return x.w.board.ruleAdd({
		text: RULE,
		projectId: null,
		prefer: "answer",
		sourceTask: key,
	});
};

describe("owner rules (ADR 0077)", () => {
	it("decides the same kind of stop on another task by a saved rule, quietly, and says which rule", async () => {
		const { x, statuses } = await open();
		const first = x.task("a");

		await x.drag(first);
		await stop(x, first);
		await brief(x, first, null);
		expect(x.w.stageOf(first)).toBe("needs_human");

		const rule = await ownerAnswersAndSaves(x, first);

		expect(x.w.stageOf(first)).not.toBe("needs_human");

		const second = x.task("b");

		await x.drag(second);
		await stop(x, second);
		// The stop waits for its brief: not announced while a rule may decide it.
		await x.w.time(WINDOW_MS * 2);
		expect(announced(x, statuses, second)).toEqual({
			toast: false,
			push: false,
		});

		await brief(x, second, { id: rule.id, option: 0 });
		await x.w.time(WINDOW_MS * 2);

		expect(x.w.stageOf(second)).not.toBe("needs_human");
		expect(outcomeOf(x, second)).toBe(RuleOutcomeKind.Applied);
		expect(x.w.systemOf(second)).toContain(
			`Gaffer: решил сам по правилу №${rule.id} «${RULE}»: Ответить: порт 8080`,
		);
		expect(announced(x, statuses, second)).toEqual({
			toast: false,
			push: false,
		});
		expect(x.w.store.getRule(rule.id)).toMatchObject({ uses: 1 });
		expect((await x.w.board.task({ key: second })).ruleUse).toMatchObject({
			ruleId: rule.id,
			optionLabel: "Ответить: порт 8080",
		});
	});

	it("never takes an option on the hard list: the card waits and the stop is announced", async () => {
		const { x, statuses } = await open();
		const rule = await x.w.board.ruleAdd({ text: RULE, projectId: null });
		const key = x.task("a");

		await x.drag(key);
		await stop(x, key);
		await brief(x, key, { id: rule.id, option: 1 });
		await x.w.time(WINDOW_MS * 2);

		expect(x.w.stageOf(key)).toBe("needs_human");
		expect(outcomeOf(x, key)).toBe(RuleOutcomeKind.Hard);
		expect((await x.w.board.task({ key })).brief?.ruleOutcome?.kind).toBe(
			"hard",
		);
		expect(announced(x, statuses, key)).toEqual({ toast: true, push: true });
		expect(x.w.store.getRule(rule.id)?.uses).toBe(0);
	});

	it("does not decide the same stop of a task by the same rule twice in a row", async () => {
		const { x, statuses } = await open();
		const rule = await x.w.board.ruleAdd({ text: RULE, projectId: null });
		const key = x.task("a");

		await x.drag(key);
		await stop(x, key);
		await brief(x, key, { id: rule.id, option: 0 });
		expect(outcomeOf(x, key)).toBe(RuleOutcomeKind.Applied);

		await stop(x, key);
		await brief(x, key, { id: rule.id, option: 0 });
		await x.w.time(WINDOW_MS * 2);

		expect(x.w.stageOf(key)).toBe("needs_human");
		expect(outcomeOf(x, key)).toBe(RuleOutcomeKind.Loop);
		expect(x.w.store.getRule(rule.id)?.uses).toBe(1);
		expect(announced(x, statuses, key).push).toBe(true);
	});

	it("turns the rule off after two «Это было неверно», and then it is no longer offered", async () => {
		const { x } = await open();
		const rule = await x.w.board.ruleAdd({ text: RULE, projectId: null });
		const decided = async (title: string) => {
			const key = x.task(title);

			await x.drag(key);
			await stop(x, key);
			await brief(x, key, { id: rule.id, option: 0 });

			const use = (await x.w.board.task({ key })).ruleUse;

			expect(use).toBeTruthy();

			return use?.id ?? 0;
		};

		const first = await x.w.board.ruleWrong({
			useId: await decided("a"),
			choice: WrongChoice.Mark,
		});
		const second = await x.w.board.ruleWrong({
			useId: await decided("b"),
			choice: WrongChoice.Mark,
		});

		expect(first.autoDisabled).toBe(false);
		expect(second).toMatchObject({
			autoDisabled: true,
			rule: { enabled: false, wrong: 2 },
		});

		// The briefer is no longer given the rule, so it cannot name it, and the stop waits for the owner.
		const key = x.task("c");

		await x.drag(key);
		await stop(x, key);
		expect(x.w.store.rulesFor(x.w.project.id)).toEqual([]);
		await brief(x, key, null);
		expect(x.w.stageOf(key)).toBe("needs_human");
		expect(outcomeOf(x, key)).toBeUndefined();
	});
});
