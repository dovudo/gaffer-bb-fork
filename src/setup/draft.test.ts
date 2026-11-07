import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import { draftPrompt } from "./draft-prompt.js";
import { replyJson } from "./draft-read.js";

describe("draftPrompt", () => {
	it("holds the description, the path, the spec schema and every block kind", () => {
		const prompt = draftPrompt("add a security review stage", "/repo/demo");

		expect(prompt).toContain("add a security review stage");
		expect(prompt).toContain("/repo/demo");
		expect(prompt).toContain('"stages"');

		for (const kind of Object.values(BlockKind)) {
			if (kind !== BlockKind.Custom) {
				expect(prompt).toContain(`- ${kind}: params`);
			}
		}
	});

	it("never offers the custom block and forbids it", () => {
		const prompt = draftPrompt("lint every task", "/repo/demo");

		expect(prompt).not.toContain('"custom"');
		expect(prompt).not.toContain("- custom: params");
		expect(prompt).toContain(
			"- Never use the custom block; custom effects are added only by a person.",
		);
	});
});

describe("replyJson", () => {
	it("parses the last json block", () => {
		const reply =
			'First:\n```json\n{"a":1}\n```\nThen:\n```json\n{"b":2}\n```\n';

		expect(replyJson(reply)).toEqual({ json: { b: 2 } });
	});

	it("gives a reason for plain text and for broken JSON", () => {
		expect(replyJson("no spec here")).toEqual({
			reason: "no json block in the reply",
		});
		expect(replyJson("```json\n{broken\n```")).toMatchObject({
			reason: expect.stringMatching(/^invalid JSON: /),
		});
	});
});
