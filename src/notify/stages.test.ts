import { describe, expect, it } from "vitest";
import { messageOf } from "./message.js";
import { announces, noticeOf } from "./stages.js";
import { NotifyMode } from "./types.js";

describe("notify stages", () => {
	it("announces a stage the pinned spec marks as calling for a person, whatever its name", () => {
		expect(noticeOf("review", true)?.label).toBe("Принять результат?");
		expect(noticeOf("plan_review", true)?.label).toBe("Утвердить план?");
		expect(noticeOf("check", true)).toMatchObject({
			level: NotifyMode.Attention,
			waits: true,
			reasoned: false,
		});
		expect(noticeOf("needs_human", true)?.reasoned).toBe(true);
	});

	it("does not announce a stage the spec does not mark, even one named like a built-in", () => {
		expect(noticeOf("review", false)).toBeUndefined();
		expect(noticeOf("building", false)).toBeUndefined();
	});

	it("announces done only for notify=all, and only as a report", () => {
		const done = noticeOf("done", false);

		expect(done).toMatchObject({ waits: false });
		expect(done && announces(NotifyMode.All, done)).toBe(true);
		expect(done && announces(NotifyMode.Attention, done)).toBe(false);
	});

	it("announces attention stages in attention and all, never in off", () => {
		const notice = noticeOf("check", true);

		expect(notice && announces(NotifyMode.Attention, notice)).toBe(true);
		expect(notice && announces(NotifyMode.All, notice)).toBe(true);
		expect(notice && announces(NotifyMode.Off, notice)).toBe(false);
	});
});

describe("notification text", () => {
	const entry = (stage: string, reason: string | null = null) => {
		const notice = noticeOf(stage, true);

		return {
			taskId: "t",
			key: "ABC-1",
			title: "Add\nsum",
			stage,
			label: notice?.label ?? "",
			waits: notice?.waits ?? true,
			reason,
			enteredAt: 0,
		};
	};

	it("names the task and what it waits for, with the task's title when nothing is recommended", () => {
		expect(messageOf([entry("pr_open")])).toEqual({
			title: "ABC-1: PR открыт — посмотреть?",
			body: "Add sum",
		});
		expect(messageOf([entry("plan_review")]).title).toBe(
			"ABC-1: Утвердить план?",
		);
		expect(messageOf([entry("needs_human", "tests\nfail")]).title).toBe(
			"ABC-1: tests fail",
		);
		expect(messageOf([entry("check")]).title).toBe(
			"ABC-1: нужно ваше действие",
		);
	});

	it("says the recommendation and the first sentence of now, cut to bb's limits", () => {
		const long = "Очень длинный вопрос владельцу ".repeat(6);
		const message = messageOf([
			{
				...entry("needs_human"),
				ask: {
					question: long,
					recommended: "Принять.",
					now: `${"Сделано всё. ".repeat(1)}Второе предложение.`,
				},
			},
		]);

		expect(message.title.length).toBeLessThanOrEqual(80);
		expect(message.title.startsWith("ABC-1: Очень длинный вопрос")).toBe(true);
		expect(message.body).toBe("Рекомендую: Принять. Сделано всё.");
	});

	it("words a report without the waits wording", () => {
		const done = noticeOf("done", false);

		expect(
			messageOf([{ ...entry("done"), label: done?.label ?? "", waits: false }])
				.title,
		).toBe("ABC-1: готово");
	});

	it("keeps the body inside bb's limit", () => {
		const many = Array.from({ length: 30 }, (_, index) => ({
			...entry("review"),
			key: `ABC-${index}`,
		}));

		expect(messageOf(many).body.length).toBeLessThanOrEqual(180);
		expect(messageOf(many).title).toBe("Ждут вас: 30 задач");
	});
});
