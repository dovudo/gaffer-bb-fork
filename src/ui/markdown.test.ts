import { expect, it } from "vitest";
import { parseInline, parseMarkdown } from "./markdown.js";

it("inline markup, thread links and task keys become tokens", () => {
	expect(
		parseInline(
			"**Review: BBP-4** see [thread](bbthread://thr_a1) or @thread:thr_b2, `needs-human` and `npm test`",
			["BBP"],
		),
	).toEqual([
		{
			kind: "bold",
			children: [
				{ kind: "text", text: "Review: " },
				{ kind: "task", key: "BBP-4" },
			],
		},
		{ kind: "text", text: " see " },
		{ kind: "thread", label: "thread", threadId: "thr_a1" },
		{ kind: "text", text: " or " },
		{ kind: "thread", label: "thr_b2", threadId: "thr_b2" },
		{ kind: "text", text: ", " },
		{ kind: "code", text: "needs-human" },
		{ kind: "text", text: " and " },
		{ kind: "code", text: "npm test" },
	]);
});

it("only keys of known trackers become task links", () => {
	expect(
		parseInline("UTF-8, SHA-256 and ISO-8601 are not BBP-12 or OPS-3", [
			"BBP",
			"OPS",
		]),
	).toEqual([
		{ kind: "text", text: "UTF-8, SHA-256 and ISO-8601 are not " },
		{ kind: "task", key: "BBP-12" },
		{ kind: "text", text: " or " },
		{ kind: "task", key: "OPS-3" },
	]);
});

it("no known trackers means no task links", () => {
	expect(parseInline("see BBP-12")).toEqual([
		{ kind: "text", text: "see BBP-12" },
	]);
	expect(parseInline("see BBP-12", [])).toEqual([
		{ kind: "text", text: "see BBP-12" },
	]);
});

it("the tracker prefixes reach nested markup, headings and lists", () => {
	const blocks = parseMarkdown("# Fix *BBP-1*\n\n- after BBP-2\n- not UTF-8", [
		"BBP",
	]);
	expect(blocks).toEqual([
		{
			kind: "heading",
			inline: [
				{ kind: "text", text: "Fix " },
				{ kind: "italic", children: [{ kind: "task", key: "BBP-1" }] },
			],
		},
		{
			kind: "list",
			ordered: false,
			items: [
				[
					{ kind: "text", text: "after " },
					{ kind: "task", key: "BBP-2" },
				],
				[{ kind: "text", text: "not UTF-8" }],
			],
		},
	]);
});

it("lists, fenced code and paragraphs are separate blocks", () => {
	const blocks = parseMarkdown(
		"Intro line\n\n- pass lint\n- FAIL test: boom\n\n```\na -> b\n```",
	);
	expect(blocks.map((block) => block.kind)).toEqual([
		"paragraph",
		"list",
		"code",
	]);
	const list = blocks[1];
	expect(
		list?.kind === "list" && list.items.length === 2 && !list.ordered,
	).toBeTruthy();
});
