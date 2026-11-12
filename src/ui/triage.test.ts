import { describe, expect, it } from "vitest";
import { CheckKind, Priority } from "../contract/index.js";
import { briefInput } from "../intake/fixtures.js";
import { Phase } from "../triage/types.js";
import { acceptsEnter, criteriaLines, gateLines } from "./proposal.js";
import { previewText, triageLine, triageRunning } from "./triage.js";

const run = (
	over: Partial<Parameters<typeof triageLine>[0] & object> = {},
) => ({
	phase: Phase.Triage,
	error: null,
	total: 30,
	checked: 12,
	stale: false,
	proposals: [],
	...over,
});

describe("the header line", () => {
	it("shows the progress while the run goes and the proposals waiting after it", () => {
		expect(triageLine(null)).toBeNull();
		expect(triageLine(run())).toBe("Triage: checking 12/30…");
		expect(triageLine(run({ phase: Phase.Proposals }))).toBe(
			"Triage: writing proposals…",
		);
		expect(
			triageLine(
				run({
					phase: Phase.Done,
					proposals: [
						{ status: "pending" },
						{ status: "pending" },
						{ status: "accepted" },
					],
				}),
			),
		).toBe("Triage: 2 proposals waiting in Needs you");
		expect(
			triageLine(
				run({ phase: Phase.Done, proposals: [{ status: "pending" }] }),
			),
		).toBe("Triage: 1 proposal waiting in Needs you");
		expect(triageLine(run({ phase: Phase.Done }))).toBe(
			"Triage: nothing to propose",
		);
		expect(triageLine(run({ phase: Phase.Failed }))).toContain("stopped");
		expect(triageLine(run({ stale: true }))).toContain("interrupted");
	});

	it("polls only while the run goes", () => {
		expect(triageRunning(run())).toBe(true);
		expect(triageRunning(run({ phase: Phase.Done }))).toBe(false);
		expect(triageRunning(run({ stale: true }))).toBe(false);
		expect(triageRunning(null)).toBe(false);
	});
});

describe("the confirmation sentence", () => {
	it("says what will run", () => {
		expect(
			previewText({
				total: 30,
				inGaffer: 5,
				outside: 25,
				unchanged: 0,
				cheap: "claude-code/claude-haiku-5-5",
				strong: "claude-code/claude-opus-5-5",
				maxProposals: 15,
			}),
		).toBe(
			"30 threads to check (5 already in Gaffer, 25 outside), cheap model claude-code/claude-haiku-5-5, strong model claude-code/claude-opus-5-5 for the unfinished ones, at most 15 proposals.",
		);
	});
});

describe("the proposal section", () => {
	it("splits criteria into MUST and WANT and lists gates", () => {
		const brief = briefInput();
		const withWant = {
			...brief,
			contract: {
				...brief.contract,
				criteria: [
					...brief.contract.criteria,
					{
						id: "c3",
						text: "Nice to have",
						priority: Priority.Want,
						check: { kind: CheckKind.Owner, how: "ask" },
					},
				],
			},
		};
		const lines = criteriaLines(withWant);

		expect(lines.must.map((item) => item.id)).toEqual(["c1", "c2"]);
		expect(lines.want.map((item) => item.id)).toEqual(["c3"]);
		expect(gateLines(withWant)).toEqual([
			"send: the first real send to the team",
		]);
	});

	it("Enter on the focused section accepts; Enter in a child or with Shift does not", () => {
		const section = {};

		expect(
			acceptsEnter({ key: "Enter", target: section, currentTarget: section }),
		).toBe(true);
		expect(
			acceptsEnter({ key: "Enter", target: {}, currentTarget: section }),
		).toBe(false);
		expect(
			acceptsEnter({
				key: "Enter",
				target: section,
				currentTarget: section,
				shiftKey: true,
			}),
		).toBe(false);
		expect(
			acceptsEnter({ key: "a", target: section, currentTarget: section }),
		).toBe(false);
	});
});
