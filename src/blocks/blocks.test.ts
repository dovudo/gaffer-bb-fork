import { describe, expect, it } from "vitest";
import { noopPorts } from "../effects/index.js";
import { catalogue } from "./catalogue.js";
import { BlockKind, effectsOf } from "./index.js";

const goto = (params: Record<string, unknown>) => ({ block: "goto", params });

const problem = (input: unknown) => () => effectsOf(noopPorts, input);

describe("catalogue", () => {
	it("has one block per kind", () => {
		expect(Object.keys(catalogue).sort()).toEqual(
			Object.values(BlockKind).sort(),
		);
	});
});

describe("effectsOf", () => {
	it("builds one effect per entry, under any effect name", () => {
		const effects = effectsOf(noopPorts, { plann: goto({ stage: "todo" }) });

		expect(Object.keys(effects)).toEqual(["plann"]);
	});

	it("rejects input that is not a record", () => {
		expect(problem("x")).toThrow(
			"composition: Invalid input: expected record, received string",
		);
	});

	it("rejects an entry that is not a block reference", () => {
		expect(problem({ plan: { block: "nope", params: {} } })).toThrow(
			'effect plan: block Invalid option: expected one of "goto"|',
		);
		expect(problem({ plan: { block: "goto" } })).toThrow(
			"effect plan: params Invalid input: expected record, received undefined",
		);
	});

	it.each([
		[{}, "stage Invalid input: expected string, received undefined"],
		[{ stage: "" }, "stage Too small: expected string to have >=1 characters"],
		[{ stage: "todo", extra: 1 }, 'Unrecognized key: "extra"'],
	])("rejects the params %j", (params, issue) => {
		expect(problem({ plan: goto(params) })).toThrow(
			`effect plan: block goto: ${issue}`,
		);
	});

	it("reports the first bad entry", () => {
		const input = {
			plan: goto({ stage: "todo" }),
			start: goto({}),
			stop: { block: "nope", params: {} },
		};

		expect(problem(input)).toThrow("effect start: block goto: stage");
	});
});

describe("custom block", () => {
	const custom = (params: Record<string, unknown>) => () =>
		effectsOf(noopPorts, { lint: { block: "custom", params } });

	it("accepts a script or a command", () => {
		expect(custom({ script: "lint", pass: "review" })).not.toThrow();
		expect(custom({ command: "npm run lint", pass: "review" })).not.toThrow();
	});

	it.each([
		[{ pass: "review" }],
		[{ script: "lint", command: "npm run lint", pass: "review" }],
	])("rejects %j: not exactly one", (params) => {
		expect(custom(params)).toThrow("set exactly one of script or command");
	});
});
