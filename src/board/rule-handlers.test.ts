import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { WrongChoice } from "../rules/index.js";

describe("the rules RPCs (ADR 0077)", () => {
	it("saves a rule from an answer with its project and source, lists, edits and removes it", async () => {
		const board = createTestBoard();
		const added = await board.handlers.ruleAdd({
			text: "  Порт   8080. ",
			projectId: board.projectId,
			prefer: "answer",
			sourceTask: "ABC-1",
		});

		expect(added).toMatchObject({
			text: "Порт 8080.",
			project: { id: board.projectId },
			prefer: "answer",
			sourceTask: "ABC-1",
			enabled: true,
		});
		expect(added.sourceAt).not.toBeNull();
		expect(
			(await board.handlers.ruleEdit({ id: added.id, text: "Порт 9090." }))
				.text,
		).toBe("Порт 9090.");
		expect(
			(await board.handlers.ruleEnable({ id: added.id, enabled: false }))
				.enabled,
		).toBe(false);
		expect((await board.handlers.rulesExport()).markdown).toContain(
			"№1 Порт 9090.",
		);
		await board.handlers.ruleRemove({ id: added.id });
		const orphan = board.store.addRule({
			scope: "deleted-project",
			text: "Старое.",
			prefer: "",
			sourceTask: null,
			sourceAt: null,
			at: 1,
		});

		expect((await board.handlers.rulesList())[0]?.project?.name).toBe(
			"удалённый проект",
		);
		board.store.removeRule(orphan.id);
		expect(await board.handlers.rulesList()).toEqual([]);
		await expect(
			board.handlers.ruleEdit({ id: added.id, text: "x" }),
		).rejects.toThrow("правила №1 нет");
	});

	it("marks a decision wrong and turns the rule off at the second", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("t", "needs_human");
		const rule = await board.handlers.ruleAdd({
			text: "Порт 8080.",
			projectId: null,
		});
		const use = (at: number) =>
			board.store.recordRuleUse({
				ruleId: rule.id,
				taskId: task.id,
				counter: at,
				stage: "needs_human",
				reason: null,
				optionLabel: "Ответить",
				action: "answer",
				at,
			}).id;

		expect(
			await board.handlers.ruleWrong({
				useId: use(1),
				choice: WrongChoice.Mark,
			}),
		).toMatchObject({ autoDisabled: false, rule: { wrong: 1, enabled: true } });
		expect(
			await board.handlers.ruleWrong({
				useId: use(2),
				choice: WrongChoice.Mark,
			}),
		).toMatchObject({ autoDisabled: true, rule: { wrong: 2, enabled: false } });
		expect(
			(await board.handlers.task({ key: task.key })).ruleUse,
		).toMatchObject({
			ruleId: rule.id,
			optionLabel: "Ответить",
			wrong: true,
			ruleEnabled: false,
		});
	});
});
