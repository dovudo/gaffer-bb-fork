import { describe, expect, it } from "vitest";
import { LaneId } from "./lane-table.js";
import { nowLine } from "./now-line.js";

const base = { stageTitle: "AI review (Sol)", blockedBy: [] as string[] };

describe("nowLine", () => {
	it("says gaffer works and nothing is needed in the lanes gaffer drives", () => {
		expect(nowLine({ ...base, lane: LaneId.Checking })).toEqual({
			who: "gaffer",
			text: "Gaffer is checking the work: AI review (Sol). Nothing is needed from you.",
		});
		expect(
			nowLine({
				...base,
				stageTitle: "Building",
				lane: LaneId.Working,
				cycle: { round: 2, maxRounds: 6 },
			})?.text,
		).toBe(
			"Gaffer is working: Building, round 2 of 6. Nothing is needed from you.",
		);
		expect(
			nowLine({
				...base,
				lane: LaneId.Working,
				cycle: { round: 0, maxRounds: 6 },
			})?.text,
		).not.toContain("round");
	});

	it("says the task waits for the person under Needs you and after an error", () => {
		expect(
			nowLine({ ...base, stageTitle: "Needs human", lane: LaneId.NeedsYou })
				?.who,
		).toBe("you");
		expect(nowLine({ ...base, lane: LaneId.Working, failed: true })).toEqual({
			who: "you",
			text: "Stopped on an error in AI review (Sol). It waits for you: the message below says what failed.",
		});
	});

	it("names what a task that has not started waits for", () => {
		expect(
			nowLine({ ...base, lane: LaneId.Backlog, blockedBy: ["TP-5", "TP-13"] }),
		).toEqual({ who: "idle", text: "Not started: waits for TP-5, TP-13." });
		expect(nowLine({ ...base, lane: LaneId.Backlog })?.text).toBe(
			"Not started. Drag it to To start and it runs by itself.",
		);
		expect(
			nowLine({
				...base,
				lane: LaneId.Start,
				queueReason: "waits for a free slot",
			})?.text,
		).toBe("In the queue: waits for a free slot. Nothing is needed from you.");
	});

	it("says when a waiting task wakes and what it checks then", () => {
		expect(
			nowLine({
				...base,
				lane: LaneId.Waiting,
				waiting: { until: "2026-11-14 09:00", waitFor: "the nightly run" },
			})?.text,
		).toBe(
			"Waiting until 2026-11-14 09:00 (the nightly run). Gaffer wakes the task by itself. Nothing is needed from you.",
		);
	});

	it("is silent for a finished task, a goal and an unknown lane", () => {
		expect(nowLine({ ...base, lane: LaneId.Done })).toBeNull();
		expect(nowLine({ ...base, lane: LaneId.Canceled })).toBeNull();
		expect(nowLine({ ...base, lane: LaneId.Goals })).toBeNull();
		expect(nowLine({ ...base, lane: undefined })).toBeNull();
	});

	it("says the agent is stopping while a stop is in flight", () => {
		expect(
			nowLine({ ...base, lane: LaneId.Working, stopping: true })?.text,
		).toBe("Stopping the agent…");
	});
});

describe("the stop reason of a failed check", () => {
	it("keeps a reason with a code block in one piece and titles a checks failure", async () => {
		const { explainStop, reasonParts } = await import("./explain.js");
		const reason =
			"verify failed after 3 attempts: convex:\n```\nFAIL a; b\n```";

		expect(reasonParts(reason)).toEqual([reason]);
		expect(reasonParts("one; two")).toEqual(["one", "two"]);
		expect(explainStop(reason).title).toBe("The project's checks failed");
		expect(explainStop("verify failed after rebasing: x").title).toBe(
			"Checks failed after updating from main",
		);
	});
});
