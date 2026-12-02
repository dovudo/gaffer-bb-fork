import { describe, expect, it } from "vitest";
import { focusCli } from "../../test/fixtures/focus-cli.js";
import { HermesAct } from "../hermes/act-types.js";

const FIELDS = [
	"id",
	"key",
	"title",
	"project",
	"section",
	"waitingSince",
	"waited",
	"goal",
	"done",
	"now",
	"question",
	"why",
	"recommended",
	"choices",
];

describe("queue", () => {
	it("lists the Focus decisions longest-waiting first, then the start questions, in the contract's shape", async () => {
		const cli = focusCli();
		const { exitCode, body } = await cli.json(["queue"]);

		expect(exitCode).toBe(0);
		expect(body.counts).toEqual({ decide: 3, start: 1 });
		expect(body.items.map((item: { key: string }) => item.key)).toEqual([
			"TP-3",
			"TP-2",
			"TP-1",
			"TP-4",
		]);
		expect(Object.keys(body.items[0])).toEqual(FIELDS);
		expect(body.items[2]).toMatchObject({
			section: "decide",
			project: "ExampleProject",
			waitingSince: 3_000,
			question: "Принять результат?",
			choices: [
				{ n: 1, label: "Принять", confirm: true, open: false, text: false },
				{
					n: 2,
					label: "Вернуть с указанием",
					confirm: false,
					open: false,
					text: true,
				},
			],
		});
		expect(body.items[3]).toMatchObject({
			section: "start",
			question: "Взять в работу?",
			why: "Да, стоит сделать.",
			recommended: 0,
		});
		expect(body.items[0].id).toMatch(/^TP-3:[0-9a-f]{12}$/);
		expect(cli.calls).toEqual([]);
	});

	it("prints a short list without --json", async () => {
		const result = await focusCli().run(["queue"], {});

		expect(result.stdout).toContain("Waiting for you: 3 to decide, 1 to start");
		expect(result.stdout).toContain("  2. Вернуть с указанием");
	});
});

describe("decide", () => {
	it("refuses a choice that cannot be taken back without --confirm, saying what it would do", async () => {
		const cli = focusCli();
		const refused = await cli.json(["decide", "TP-2", "4"]);

		expect(refused.exitCode).not.toBe(0);
		expect(refused.body.error.code).toBe("needs_confirm");
		expect(refused.body.error.message).toContain(
			"Задача закроется в Hermes и в Gaffer как ненужная.",
		);
		expect(cli.calls).toEqual([]);

		const done = await cli.json(["decide", "TP-2", "4", "--confirm"]);

		expect(done.body).toMatchObject({
			ok: true,
			key: "TP-2",
			n: 4,
			label: "Не нужно",
		});
		expect(cli.calls).toEqual([
			{ call: "hermesAct", args: [HermesAct.Dismiss] },
		]);
	});

	it("refuses a choice only the task panel runs", async () => {
		const cli = focusCli();
		const queue = await cli.json(["queue"]);
		const open = queue.body.items[0].choices.findIndex(
			(choice: { open: boolean }) => choice.open,
		);
		const refused = await cli.json(["decide", "TP-3", String(open + 1)]);

		expect(open).toBeGreaterThanOrEqual(0);
		expect(refused.body.error.code).toBe("panel_only");
		expect(cli.calls).toEqual([]);
	});

	it("needs --text for a choice that goes with an instruction, and refuses text for one that does not", async () => {
		const cli = focusCli();

		expect((await cli.json(["decide", "TP-1", "2"])).body.error.code).toBe(
			"needs_text",
		);
		expect(
			(await cli.json(["decide", "TP-1", "1", "--text", "x"])).body.error.code,
		).toBe("takes_no_text");
		expect(cli.calls).toEqual([]);

		await cli.json(["decide", "TP-1", "2", "--text", "Добавь тест"]);

		expect(cli.calls).toEqual([
			{ call: "effect", args: ["rework", "Добавь тест"] },
		]);
	});

	it("runs nothing when the ask changed, the task does not wait, the choice or the task is unknown", async () => {
		const cli = focusCli();
		const id = (await cli.json(["queue"])).body.items[2].id;

		expect(
			(await cli.json(["decide", "TP-1", "1", "--id", "TP-1:000000000000"]))
				.body.error.code,
		).toBe("ask_changed");
		expect((await cli.json(["decide", "TP-5", "1"])).body.error.code).toBe(
			"not_waiting",
		);
		expect((await cli.json(["decide", "TP-1", "9"])).body.error.code).toBe(
			"no_such_choice",
		);
		expect((await cli.json(["decide", "TP-99", "1"])).body.error.code).toBe(
			"task_not_found",
		);
		expect(cli.calls).toEqual([]);

		expect(
			(await cli.json(["decide", "TP-1", "1", "--id", id])).body.error.code,
		).toBe("needs_confirm");
		await cli.json(["decide", "TP-1", "1", "--id", id, "--confirm"]);

		expect(cli.calls).toEqual([
			{ call: "effect", args: ["approve", undefined] },
		]);
	});

	it("starts a start question as «Начать выбранные» does", async () => {
		const cli = focusCli();

		await cli.json(["decide", "TP-4", "1"]);

		expect(cli.calls).toEqual([{ call: "start", args: [] }]);
	});

	it("passes the server's refusal on with a non-zero exit", async () => {
		const cli = focusCli("effect");
		const refused = await cli.json(["decide", "TP-1", "1", "--confirm"]);

		expect(refused.exitCode).not.toBe(0);
		expect(refused.body.error).toMatchObject({
			code: "refused",
			message: "refused",
		});
	});

	it("is refused from the task's own agent threads", async () => {
		const cli = focusCli();
		const task = cli.store.getTaskByKey("TP-1");

		cli.store.attachThread({
			taskId: task?.id,
			threadId: "thr_builder",
			presetName: "haiku",
			title: "b",
		});

		const refused = await cli.json(["decide", "TP-1", "1"], {
			threadId: "thr_builder",
		});
		const steer = await cli.json(["steer", "TP-1", "--text", "x"], {
			threadId: "thr_builder",
		});

		expect(refused.body.error.code).toBe("owner_only");
		expect(steer.body.error.code).toBe("owner_only");
		expect(cli.calls).toEqual([]);
	});
});

describe("steer", () => {
	it("sends a waiting task's words as the card does, any other task's as a comment", async () => {
		const cli = focusCli();

		await cli.json(["steer", "TP-1", "--text", "Поправь"]);
		await cli.json(["steer", "TP-2", "--text", "Запиши файл"]);
		await cli.json(["steer", "TP-5", "--text", "Начни с тестов"]);

		expect(cli.calls).toEqual([
			{ call: "effect", args: ["rework", "Поправь"] },
			{ call: "hermesAnswer", args: [{}, "Запиши файл"] },
			{ call: "comment", args: ["Начни с тестов"] },
		]);
	});
});
