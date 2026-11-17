import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { gateFound, neededFromOwner } from "./gates.js";

const round = (owner: string, round = 1) =>
	`Round ${round}: working on c1\n\n## Done\nwrote it\n\n## Evidence\nran it\n\n## Needs owner\n${owner}\n\n## Ideas (not done)\nrename x\n`;

describe("neededFromOwner", () => {
	it.each([
		[
			"a line",
			"Deploy to production: run `make deploy`",
			"Deploy to production: run `make deploy`",
		],
		[
			"a list",
			"- send the mail\n- pay the invoice",
			"send the mail\npay the invoice",
		],
		[
			"a sentence that starts with no",
			"No access to prod; grant it",
			"No access to prod; grant it",
		],
		[
			"a word that only starts like none",
			"Nonexistent bucket: create it",
			"Nonexistent bucket: create it",
		],
	])("reads %s under the heading", (_name, owner, expected) => {
		expect(neededFromOwner(round(owner))).toBe(expected);
	});

	it.each([
		"none",
		"None.",
		"nothing",
		"n/a",
		"-",
		"- none",
		"(none)",
		"",
		"  ",
		"none (non-blocking question sent about the cache key)",
		"none (non-blocking question sent about\nthe cache key)",
		"None. The owner question is not blocking.",
		"**none** — the question was sent",
		"Nothing; all done.",
		"n/a: no gated step",
		"No.",
		"- (none)",
	])("treats %j as nothing left", (owner) => {
		expect(neededFromOwner(round(owner))).toBeNull();
	});

	it("reads the other ways to write a heading", () => {
		expect(neededFromOwner("Round 1: c1\nNeeds owner: push the button\n")).toBe(
			"push the button",
		);
		expect(
			neededFromOwner("Round 1: c1\n**Needs owner:** push the button\nDone: x"),
		).toBe("push the button");
		expect(neededFromOwner("Round 1: c1\n### Needs owner\n* push\n")).toBe(
			"push",
		);
		expect(neededFromOwner("Round 1: c1\nNeeds owner\nsend it\n")).toBe(
			"send it",
		);
	});

	it("stops at the next section and at a heading it does not know", () => {
		expect(neededFromOwner(round("send it"))).toBe("send it");
		expect(
			neededFromOwner("Round 1: c1\n## Needs owner\nsend it\n## Notes\nmore\n"),
		).toBe("send it");
		expect(
			neededFromOwner("Round 1: c1\n## Needs owner\nnone\n## Notes\nsend it\n"),
		).toBeNull();
	});

	it("judges only the last round, the earlier ones are history", () => {
		const text = `${round("send it", 1)}\n${round("none", 2)}`;

		expect(neededFromOwner(text)).toBeNull();
		expect(neededFromOwner(`${round("none", 1)}\n${round("send it", 2)}`)).toBe(
			"send it",
		);
	});

	it("a file with no round line is read whole; no file, no section and a mention in prose are nothing", () => {
		expect(neededFromOwner("## Needs owner\nsend it\n")).toBe("send it");
		expect(neededFromOwner(null)).toBeNull();
		expect(neededFromOwner("Round 1: c1\n## Done\nall\n")).toBeNull();
		expect(
			neededFromOwner("Round 1: c1\n## Done\n- Needs owner: not me\n"),
		).toBeNull();
		expect(neededFromOwner("Round 1: c1\nI Needs owner nothing\n")).toBeNull();
	});
});

describe("gateFound", () => {
	const gated = contractOf();

	it("names what the builder left for the owner", () => {
		expect(gateFound(gated, round("send it to the team"))).toContain(
			"send it to the team",
		);
	});

	it("a contract with gates and no PROGRESS.md cannot show that nothing was prepared", () => {
		expect(gateFound(gated, null)).toContain("no PROGRESS.md");
	});

	it("is clear when nothing is left, and a contract without gates needs no report", () => {
		expect(gateFound(gated, round("none"))).toBeNull();
		expect(gateFound({ ...gated, gates: [] }, null)).toBeNull();
	});
});
