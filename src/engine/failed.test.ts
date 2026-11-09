import type { Task } from "gaffer";
import { describe, expect, it } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import type { BoardData } from "../flow/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import type { Pinned } from "../versions/index.js";
import { InternalEffect } from "../versions/index.js";
import {
	currentFailure,
	effectFailedReason,
	shownFailure,
	unparkedFailure,
} from "./failed.js";

const pinned: Pinned = {
	ok: true,
	pin: null,
	version: null,
	spec: KANBAN_SPEC,
};

// building: onEnter build, actions built/stop/backlog/cancel. review: no onEnter, approve/rework/...
const coreIn = (
	stageName: string,
	change: Partial<Task<BoardData>> = {},
	data: Partial<BoardData> = {},
): Task<BoardData> => {
	const base = fakeContext({ taskId: "t1", ...data }).task;

	return {
		...base,
		stageName,
		enteredAt: 10,
		counter: 11,
		lastError: { effectName: "build", message: "boom" },
		...change,
	};
};

describe("currentFailure", () => {
	it("is the stage's own onEnter effect that threw and is not running", () => {
		expect(currentFailure(pinned, coreIn("building"))).toEqual({
			effect: "build",
			message: "boom",
		});
	});

	it("names the pinned onEnter when the core ran the shared `enter`", () => {
		const core = coreIn("building", {
			lastError: { effectName: InternalEffect.Enter, message: "boom" },
		});

		expect(currentFailure(pinned, core)?.effect).toBe("build");
	});

	it("is nothing without an error, while an effect runs, or with an unreadable pin", () => {
		expect(
			currentFailure(pinned, coreIn("building", { lastError: null })),
		).toBe(null);
		expect(
			currentFailure(pinned, coreIn("building", { effectName: "build" })),
		).toBe(null);
		expect(
			currentFailure({ ok: false, reason: "bad pin" }, coreIn("building")),
		).toBe(null);
		expect(currentFailure(pinned, coreIn("nowhere"))).toBe(null);
	});

	it("is not an old error of an effect that does not belong to the stage", () => {
		const core = coreIn("building", {
			lastError: { effectName: "gate", message: "old" },
			counter: 20,
		});

		expect(currentFailure(pinned, core)).toBe(null);
	});

	it("is an action of the stage only when it ran after the task entered", () => {
		const failed = { effectName: "approve", message: "head moved" };

		// Entered review and nothing ran since: the error is from before the entry.
		expect(
			currentFailure(
				pinned,
				coreIn("review", { lastError: failed, counter: 10 }),
			),
		).toBe(null);
		expect(
			currentFailure(
				pinned,
				coreIn("review", { lastError: failed, counter: 12 }),
			),
		).toEqual({ effect: "approve", message: "head moved" });
		// A stage that starts an effect: the entry effect takes one more counter.
		const stop = { effectName: "stop", message: "no threads" };

		expect(
			currentFailure(
				pinned,
				coreIn("building", { lastError: stop, counter: 11 }),
			),
		).toBe(null);
		expect(
			currentFailure(
				pinned,
				coreIn("building", { lastError: stop, counter: 12 }),
			),
		).toEqual({ effect: "stop", message: "no threads" });
	});

	it("cuts a long message", () => {
		const core = coreIn("building", {
			lastError: { effectName: "build", message: "x".repeat(2000) },
		});

		expect(currentFailure(pinned, core)?.message).toHaveLength(500);
	});
});

describe("what is parked and what is shown", () => {
	it("a parked task is not parked again, and shows the failure the park kept", () => {
		const effectError = { effect: "gate", message: "boom" };
		const core = coreIn(
			"needs_human",
			{ lastError: { effectName: "gate", message: "boom" } },
			{ effectError },
		);

		expect(unparkedFailure(pinned, core)).toBe(null);
		expect(shownFailure(pinned, core)).toEqual(effectError);
	});

	it("an unparked failure is both parked for and shown", () => {
		const core = coreIn("building");

		expect(unparkedFailure(pinned, core)).toEqual(shownFailure(pinned, core));
		expect(unparkedFailure(pinned, core)).not.toBeNull();
	});

	it("a needs_human task that was parked for another reason shows nothing", () => {
		const core = coreIn("needs_human", {
			lastError: { effectName: "gate", message: "old" },
		});

		expect(shownFailure(pinned, core)).toBe(null);
	});

	it("words the reason for the person", () => {
		expect(effectFailedReason({ effect: "gate", message: "boom" })).toBe(
			"Effect gate crashed: boom",
		);
	});
});
