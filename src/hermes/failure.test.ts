import { describe, expect, it } from "vitest";
import {
	failureOf,
	MISSING_PLUGIN,
	NO_BB,
	OLD_PLUGIN,
	TOO_LONG,
} from "./failure.js";
import { FailureKind } from "./types.js";

const out = (exitCode: number, stderr: string, stdout = "") => ({
	exitCode,
	stdout,
	stderr,
});

describe("a failed Hermes call in plain words", () => {
	it("tells a missing plugin, a missing bb and an old plugin apart", () => {
		expect(failureOf(out(1, "error: unknown command 'hermes'\n"))).toEqual({
			kind: FailureKind.Missing,
			message: MISSING_PLUGIN,
		});
		expect(failureOf(out(127, "Error: spawn bb ENOENT"))).toEqual({
			kind: FailureKind.Missing,
			message: NO_BB,
		});
		expect(failureOf(out(1, "Usage:\n  bb hermes status [--json]"))).toEqual({
			kind: FailureKind.Old,
			message: OLD_PLUGIN,
		});
	});

	it("passes Hermes' own refusal on and says when a wait ran out", () => {
		expect(
			failureOf(out(1, "Hermes ещё работает над прошлым сообщением.\n")),
		).toEqual({
			kind: FailureKind.Refused,
			message: "Hermes: Hermes ещё работает над прошлым сообщением.",
		});
		expect(failureOf(out(2, "")).kind).toBe(FailureKind.Timeout);
		expect(failureOf(out(3, "")).message).toBe("Hermes не ответил (код 3).");
		expect(failureOf(out(124, "stopped by SIGTERM")).message).toBe(TOO_LONG);
		expect(failureOf(out(1, "x".repeat(1000))).message.length).toBe(400);
	});
});
