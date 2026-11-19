import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import type { CliOutput } from "./cli.js";
import { hermesClient } from "./client.js";
import { CloseAct, FailureKind, FollowUpState } from "./types.js";

const recording = (answer: CliOutput) => {
	const calls: { args: readonly string[]; timeoutMs: number }[] = [];
	const client = hermesClient(async (args, timeoutMs) => {
		calls.push({ args, timeoutMs });

		return answer;
	});

	return { calls, client };
};

const json = (value: unknown, exitCode = 0) => ({
	exitCode,
	stdout: JSON.stringify(value),
	stderr: "",
});

describe("the Hermes client", () => {
	it("reads the review and checks its shape", async () => {
		const { client, calls } = recording(json(recordedReview()));
		const read = await client.review();

		expect(calls[0]?.args).toEqual(["review", "--json"]);
		expect(read.ok && read.value.items).toHaveLength(3);

		const bad = await recording(json({ schemaVersion: 2 })).client.review();

		expect(bad.ok ? null : bad.failure.kind).toBe(FailureKind.Broken);
	});

	it("takes the review a wait printed even when the run goes on", async () => {
		const { client, calls } = recording(json(recordedReview(), 2));
		const started = await client.start();

		expect(calls[0]?.args).toEqual([
			"review-start",
			"--hours",
			"48",
			"--wait",
			"--timeout",
			"540",
			"--json",
		]);
		expect(calls[0]?.timeoutMs).toBeGreaterThan(540_000);
		expect(started.ok).toBe(true);
	});

	it("sends choices or text, always confirmed", async () => {
		const followUp = {
			state: FollowUpState.Working,
			sentAt: 1,
			finishedAt: null,
			reply: "",
			replyClipped: false,
			error: null,
		};
		const { client, calls } = recording(
			json({ confirmed: true, sessionId: "s1", runId: "r1", followUp }),
		);

		await client.send("s1", { d1: 1, d2: 0 }, null);
		await client.send("s1", {}, "Свой ответ");

		expect(calls.map((call) => call.args)).toEqual([
			[
				"review-send",
				"s1",
				"--choice",
				"d1=1",
				"--choice",
				"d2=0",
				"--json",
				"--confirm",
			],
			["review-send", "s1", "--text", "Свой ответ", "--json", "--confirm"],
		]);
	});

	it("closes, puts off for 12 hours, re-checks and opens", async () => {
		const item = recordedReview().items[0];
		const { client, calls } = recording(json(item));

		await client.close("s1", CloseAct.Done);
		await client.close("s1", CloseAct.Dismiss);
		await client.close("s1", CloseAct.Snooze);
		await client.open("s1", "work");

		expect(calls.map((call) => call.args)).toEqual([
			["review-close", "s1", "--done", "--json"],
			["review-close", "s1", "--dismiss", "--json"],
			["review-close", "s1", "--snooze", "12", "--json"],
			["open", "s1", "--profile", "work"],
		]);
	});

	it("turns a refusal into the owner's words", async () => {
		const sent = await recording({
			exitCode: 1,
			stdout: "",
			stderr: "Нет карточки для сессии s1 в текущем разборе.",
		}).client.send("s1", {}, null);

		expect(sent).toEqual({
			ok: false,
			failure: {
				kind: FailureKind.Refused,
				message: "Hermes: Нет карточки для сессии s1 в текущем разборе.",
			},
		});
	});
});
