import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";

const setup = () => {
	const cli = createTestCli();
	const project = cli.store.createProject({ prefix: "TPOPS", name: "Ops" });

	cli.store.createProject({ prefix: "OTHER", name: "Other" });

	return { ...cli, project };
};

describe("bb gaffer-bb rules (ADR 0077)", () => {
	it("adds rules for all projects and for one, lists them by project", async () => {
		const cli = setup();
		const global = await cli.json([
			"rules",
			"add",
			"--text",
			"Флаки-тест — повторить проверку.",
		]);
		const own = await cli.json([
			"rules",
			"add",
			"--text",
			"Порт 8080.",
			"--project",
			"tpops",
		]);

		await cli.json(["rules", "add", "--text", "Чужое.", "--project", "OTHER"]);

		expect(global.body.rule).toMatchObject({ scope: "global", enabled: true });
		expect(own.body.rule.scope).toBe(cli.project.id);

		const listed = await cli.json(["rules", "list", "--project", "TPOPS"]);

		expect(
			listed.body.rules.map((rule: { text: string }) => rule.text),
		).toEqual(["Флаки-тест — повторить проверку.", "Порт 8080."]);
		expect((await cli.run(["rules", "list"])).stdout).toContain("TPOPS");
		expect(cli.changes).toHaveLength(3);
	});

	it("edits, turns off and on, removes and exports", async () => {
		const cli = setup();

		await cli.json(["rules", "add", "--text", "Порт 8080."]);
		await cli.json([
			"rules",
			"edit",
			"1",
			"--text",
			"Порт 8080, кроме тестов.",
		]);
		expect((await cli.json(["rules", "disable", "1"])).body.rule).toMatchObject(
			{
				text: "Порт 8080, кроме тестов.",
				enabled: false,
			},
		);
		expect((await cli.json(["rules", "enable", "1"])).body.rule.enabled).toBe(
			true,
		);
		expect((await cli.run(["rules", "export"])).stdout).toContain(
			"## Все проекты\n\n- №1 Порт 8080, кроме тестов.",
		);
		expect((await cli.json(["rules", "remove", "1"])).body.removed).toBe(1);
		expect((await cli.run(["rules", "export"])).stdout).toContain(
			"Нет правил.",
		);
	});

	it("refuses an empty text and a rule that does not exist", async () => {
		const cli = setup();

		expect((await cli.run(["rules", "add", "--text", "  "])).exitCode).not.toBe(
			0,
		);
		expect((await cli.run(["rules", "disable", "7"])).stderr).toContain(
			"правила №7 нет",
		);
		expect(
			(await cli.run(["rules", "edit", "x", "--text", "a"])).exitCode,
		).not.toBe(0);
	});
});
