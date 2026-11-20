import { describe, expect, it } from "vitest";
import { GLOBAL_SCOPE } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { rulesMarkdown } from "./export.js";

describe("the rules as one readable file (ADR 0077)", () => {
	it("groups global rules first, then each project's, with where each came from", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "TP", name: "Почта" });
		const at = Date.parse("2026-11-20T10:00:00Z");

		store.addRule({
			scope: project.id,
			text: "Порт 8080.",
			prefer: "",
			sourceTask: "TP-3",
			sourceAt: at,
			at,
		});
		store.addRule({
			scope: GLOBAL_SCOPE,
			text: "Флаки-тест — повторить.",
			prefer: "",
			sourceTask: null,
			sourceAt: null,
			at,
		});

		expect(rulesMarkdown(store.listRules(), store.listProjects())).toBe(
			[
				"# Правила Gaffer",
				"",
				"## Все проекты",
				"",
				"- №2 Флаки-тест — повторить. _(вкл.; применено 0; неверно 0; вручную)_",
				"",
				"## Проект TP — Почта",
				"",
				"- №1 Порт 8080. _(вкл.; применено 0; неверно 0; из TP-3, 2026-11-20)_",
				"",
			].join("\n"),
		);
	});
});
