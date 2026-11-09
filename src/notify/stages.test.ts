import { describe, expect, it } from "vitest";
import { messageOf } from "./message.js";
import { NOTIFY_STAGES, notifyStages } from "./stages.js";
import { NotifyMode } from "./types.js";

describe("notify stages", () => {
	it("lists the stages a person is needed in, per mode, from one table", () => {
		expect(notifyStages(NotifyMode.Attention)).toEqual([
			"review",
			"needs_human",
			"pr_open",
			"plan_review",
		]);
		expect(notifyStages(NotifyMode.All)).toEqual([
			...notifyStages(NotifyMode.Attention),
			"done",
		]);
		expect(notifyStages(NotifyMode.Off)).toEqual([]);
		expect(NOTIFY_STAGES.map((row) => row.stage)).toEqual(
			notifyStages(NotifyMode.All),
		);
	});
});

describe("notification text", () => {
	const entry = (stage: string, reason: string | null = null) => ({
		taskId: "t",
		key: "ABC-1",
		title: "Add\nsum",
		stage,
		reason,
		enteredAt: 0,
	});

	it("names the task, what it waits for and links the board", () => {
		expect(messageOf([entry("pr_open")])).toEqual({
			title: "ABC-1 ждёт вас: PR открыт",
			body: "Add sum · /plugins/gaffer-bb/task/ABC-1",
		});
		expect(messageOf([entry("plan_review")]).title).toBe(
			"ABC-1 ждёт вас: план на подтверждение",
		);
		expect(messageOf([entry("needs_human", "tests\nfail")]).title).toBe(
			"ABC-1 ждёт вас: tests fail",
		);
	});

	it("keeps the body inside bb's limit", () => {
		const many = Array.from({ length: 30 }, (_, index) => ({
			...entry("review"),
			key: `ABC-${index}`,
		}));

		expect(messageOf(many).body.length).toBeLessThanOrEqual(180);
		expect(messageOf(many).title).toBe("30 задач(и) ждут вас");
	});
});
