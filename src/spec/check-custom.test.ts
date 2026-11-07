import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { checkEffects } from "./check-effects.js";
import { linesOf, withEffects } from "./test-spec.js";

const lines = (params: Record<string, unknown>) =>
	linesOf(
		checkEffects(
			withEffects({ lint: { block: BlockKind.Custom, params, label: "Lint" } }),
		),
	);

const command = (text: string) => lines({ command: text, pass: "todo" });

describe("checkEffects custom params", () => {
	it("accepts a script or a command", () => {
		expect(lines({ script: "lint", pass: "todo" })).toEqual([]);
		expect(command("npm run lint\nnpm test")).toEqual([]);
	});

	it("needs exactly one of script or command", () => {
		expect(lines({ pass: "todo" })).toEqual([
			"effects.lint.params: set exactly one of script or command",
		]);
	});

	it("checks the script name, fail stage and timeout", () => {
		expect(lines({ script: "Lint", pass: "todo" })).toEqual([
			"effects.lint.params.script: use a lowercase name of letters, digits and dashes that starts with a letter",
		]);
		expect(lines({ script: "lint", pass: "todo", fail: "nowhere" })).toEqual([
			'effects.lint.params.fail: unknown stage "nowhere"',
		]);
		expect(lines({ script: "lint", pass: "todo", timeoutSeconds: 0 })).toEqual([
			"effects.lint.params.timeoutSeconds: Too small: expected number to be >=1",
		]);
	});

	it("rejects a blank command", () => {
		expect(command("  \t")).toEqual([
			"effects.lint.params.command: must not be blank",
		]);
	});

	it.each(["\u0000", "\r", "\u001b[0m", "\u0085", " ", " "])(
		"rejects the control or separator %j",
		(char) => {
			expect(command(`npm test${char}`)).toEqual([
				"effects.lint.params.command: must not contain control or line separator characters (only tab and newline)",
			]);
		},
	);

	it.each(["‮", "​"])("rejects the format character %j", (char) => {
		expect(command(`npm${char} test`)).toEqual([
			"effects.lint.params.command: must not contain invisible format characters (bidi or zero-width)",
		]);
	});
});
