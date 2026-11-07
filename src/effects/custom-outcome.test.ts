import { describe, expect, it } from "vitest";
import { LINT } from "../../test/fakes/custom-ports.js";
import { exitWith } from "../../test/fakes/scripts.js";
import { StageName } from "../flow/index.js";
import { customOutcome } from "./custom-outcome.js";
import type { CustomParams } from "./types.js";

const BASE = { taskId: "t1", reason: "old" };

const outcomeOf = (
	result: Parameters<typeof customOutcome>[2],
	params: CustomParams = LINT,
) => {
	const { body, result: next } = customOutcome("script lint", params, result);

	return { body, goto: next.goto, reason: next.data?.(BASE).reason };
};

const { fail: _fail, ...NO_FAIL } = LINT;

describe("customOutcome", () => {
	it("passes on exit 0 and clears the reason", () => {
		expect(outcomeOf(exitWith(0))).toEqual({
			body: "custom script lint passed",
			goto: "review",
			reason: null,
		});
	});

	it("treats a timeout as one, also with exit 0 or SIGKILL", () => {
		const timedOut = {
			body: "custom script lint failed: timed out after 600s",
			goto: StageName.NeedsHuman,
			reason: "custom script lint failed: timed out after 600s",
		};

		expect(outcomeOf({ ...exitWith(0), timedOut: true })).toEqual(timedOut);
		expect(
			outcomeOf({
				...exitWith(0),
				code: null,
				signal: "SIGKILL",
				timedOut: true,
			}),
		).toEqual(timedOut);
	});

	it("parks a run that did not start", () => {
		expect(
			outcomeOf({ started: false, error: "could not start bash: x" }),
		).toMatchObject({
			body: "custom script lint failed: could not start bash: x",
			goto: StageName.NeedsHuman,
		});
	});

	it("routes an exit code, a signal and an unknown exit to fail with the body", () => {
		const routed = (
			result: Parameters<typeof customOutcome>[2],
			cause: string,
		) => {
			const body = `custom script lint failed: ${cause}`;

			expect(outcomeOf(result)).toEqual({
				body,
				goto: "building",
				reason: body,
			});
		};

		routed(exitWith(3, "boom"), "exit 3: boom");
		routed(
			{ ...exitWith(0, "cut"), code: null, signal: "SIGKILL" },
			"killed by SIGKILL: cut",
		);
		routed({ ...exitWith(0), code: null }, "exit unknown");
	});

	it("sets the reason on a fail route to needs_human, and parks without fail", () => {
		expect(
			outcomeOf(exitWith(1), { ...LINT, fail: StageName.NeedsHuman }),
		).toMatchObject({
			goto: StageName.NeedsHuman,
			reason: "custom script lint failed: exit 1",
		});
		expect(outcomeOf(exitWith(1), NO_FAIL)).toMatchObject({
			goto: StageName.NeedsHuman,
			reason: "custom script lint failed: exit 1",
		});
	});

	it("falls back to stdout when stderr is blank and keeps 500 code points", () => {
		expect(outcomeOf(exitWith(1, "\n", "from stdout\n")).body).toBe(
			"custom script lint failed: exit 1: from stdout",
		);

		const excerpt =
			outcomeOf(exitWith(1, "🙂".repeat(300))).body.split("exit 1: ")[1] ?? "";

		expect([...excerpt]).toHaveLength(300);
		expect(outcomeOf(exitWith(1, "x".repeat(900))).body).toBe(
			`custom script lint failed: exit 1: ${"x".repeat(500)}`,
		);
	});
});
