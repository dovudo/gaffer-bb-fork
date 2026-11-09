import { describe, expect, it } from "vitest";
import { messageOf } from "./message.js";
import { announces, noticeOf } from "./stages.js";
import { NotifyMode } from "./types.js";

describe("notify stages", () => {
	it("announces a stage the pinned spec marks as calling for a person, whatever its name", () => {
		expect(noticeOf("review", true)?.label).toBe("review");
		expect(noticeOf("plan_review", true)?.label).toBe("plan awaiting approval");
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

	it("names the task, what it waits for and links the board", () => {
		expect(messageOf([entry("pr_open")])).toEqual({
			title: "ABC-1 is waiting for you: PR open",
			body: "Add sum · /plugins/gaffer-bb/task/ABC-1",
		});
		expect(messageOf([entry("plan_review")]).title).toBe(
			"ABC-1 is waiting for you: plan awaiting approval",
		);
		expect(messageOf([entry("needs_human", "tests\nfail")]).title).toBe(
			"ABC-1 is waiting for you: tests fail",
		);
		expect(messageOf([entry("check")]).title).toBe(
			"ABC-1 is waiting for you: needs your action",
		);
	});

	it("words a report without the waits wording", () => {
		const done = noticeOf("done", false);

		expect(
			messageOf([{ ...entry("done"), label: done?.label ?? "", waits: false }])
				.title,
		).toBe("ABC-1: done");
	});

	it("keeps the body inside bb's limit", () => {
		const many = Array.from({ length: 30 }, (_, index) => ({
			...entry("review"),
			key: `ABC-${index}`,
		}));

		expect(messageOf(many).body.length).toBeLessThanOrEqual(180);
		expect(messageOf(many).title).toBe("30 task(s) waiting for you");
	});
});
