import { describe, expect, it } from "vitest";
import { ChecksState, type PrStatus } from "../pr/index.js";
import { finishedPrint, goalPrBody } from "./body.js";
import { goalPhaseOf } from "./phase.js";
import { emptyState } from "./record.js";
import { GoalPhase } from "./types.js";

const child = (key: string, stage: string) => ({
	key,
	title: `Task ${key}`,
	stage,
});
const status = (state: PrStatus["state"]): PrStatus => ({
	number: 7,
	url: "u",
	state,
	draft: true,
	mergeable: "MERGEABLE",
	checks: ChecksState.Passing,
	failing: [],
	mergeSha: null,
});
const withPr = { ...emptyState(), pr: { number: 7, url: "u" } };

describe("goalPhaseOf", () => {
	it.each([
		[
			"a local goal is always building",
			withPr,
			[child("A", "done")],
			status("OPEN"),
			false,
			GoalPhase.Building,
		],
		[
			"tasks still running",
			withPr,
			[child("A", "done"), child("B", "building")],
			status("OPEN"),
			true,
			GoalPhase.Building,
		],
		[
			"all done, PR open",
			withPr,
			[child("A", "done"), child("B", "canceled")],
			status("OPEN"),
			true,
			GoalPhase.Review,
		],
		[
			"all done, no PR yet",
			emptyState(),
			[child("A", "done")],
			undefined,
			true,
			GoalPhase.Building,
		],
		[
			"all done, publishing failed",
			{ ...emptyState(), note: "x" },
			[child("A", "done")],
			undefined,
			true,
			GoalPhase.Blocked,
		],
		[
			"only canceled tasks",
			withPr,
			[child("A", "canceled")],
			status("OPEN"),
			true,
			GoalPhase.Building,
		],
		[
			"PR closed",
			withPr,
			[child("A", "building")],
			status("CLOSED"),
			true,
			GoalPhase.Closed,
		],
		[
			"PR merged",
			withPr,
			[child("A", "done")],
			status("MERGED"),
			true,
			GoalPhase.Merged,
		],
	])("%s", (_name, state, children, pr, publishes, phase) => {
		expect(goalPhaseOf(state, children, pr, publishes)).toBe(phase);
	});
});

describe("the goal's PR body", () => {
	it("is the goal's text and a checklist of its tasks", () => {
		const body = goalPrBody({ key: "TP-19", text: "Read the mail.\n" }, [
			child("TP-20", "done"),
			child("TP-21", "building"),
			child("TP-22", "canceled"),
		]);

		expect(body).toContain(
			"Read the mail.\n\n## Tasks\n- [x] TP-20 Task TP-20\n- [ ] TP-21 Task TP-21\n- [x] ~~TP-22 Task TP-22~~ (canceled)",
		);
		expect(body).toContain("Gaffer goal TP-19");
	});

	it("changes its print only when a task finishes or is canceled", () => {
		const running = [child("A", "done"), child("B", "building")];

		expect(finishedPrint([child("A", "todo")])).toBe("");
		expect(finishedPrint(running)).toBe("A:done");
		expect(finishedPrint([child("A", "done"), child("B", "verifying")])).toBe(
			"A:done",
		);
		expect(finishedPrint([child("B", "canceled"), child("A", "done")])).toBe(
			"A:done,B:canceled",
		);
	});
});
