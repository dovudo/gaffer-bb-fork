import { parseSummary, parseVerdict, type Verdict } from "../review/index.js";
import type { Threads } from "../threads/index.js";
import { messageOf } from "./say.js";

// Time as the AI review sees it; tests pass a fake one.
export type Clock = {
	now: () => number;
	sleep: (ms: number, signal: AbortSignal) => Promise<void>;
};

export const realClock: Clock = {
	now: () => Date.now(),
	sleep: (ms, signal) =>
		new Promise((resolve, reject) => {
			if (signal.aborted) {
				reject(signal.reason);

				return;
			}

			const onAbort = () => {
				clearTimeout(timer);
				reject(signal.reason);
			};
			const timer = setTimeout(() => {
				signal.removeEventListener("abort", onAbort);
				resolve();
			}, ms);

			signal.addEventListener("abort", onAbort, { once: true });
		}),
};

export const POLL_MS = 10_000;
// A reviewer that went idle may still be flushing its last message.
export const EMPTY_OUTPUT_GRACE_MS = 60_000;

export type WaitOutcome = {
	outcome: "idle" | "error" | "blocked" | "timeout" | "gone" | "unreachable";
	detail?: string;
};

type WaitLimits = { waitSeconds: number; approvalGraceSeconds: number };

// Polls the reviewer thread. A thread blocked on an approval it cannot get is given up on.
export const waitForReviewer = async (
	agents: Threads,
	threadId: string,
	limits: WaitLimits,
	clock: Clock,
	signal: AbortSignal,
): Promise<WaitOutcome> => {
	const deadline = clock.now() + limits.waitSeconds * 1000;
	let blockedSince: number | null = null;
	let failures = 0;

	while (clock.now() < deadline) {
		let status: string;

		try {
			const info = await agents.get(threadId);

			if (info.deleted) {
				return { outcome: "gone" };
			}

			status = info.status;
			failures = 0;
		} catch (error) {
			// One failed read is noise; three in a row means bb is not answering.
			failures += 1;

			if (failures >= 3) {
				return { outcome: "unreachable", detail: messageOf(error) };
			}

			await clock.sleep(POLL_MS, signal);
			continue;
		}

		if (status === "idle" || status === "error") {
			return { outcome: status };
		}

		const pending = await agents.pending(threadId).catch(() => 0);

		if (pending > 0) {
			blockedSince ??= clock.now();

			if (clock.now() - blockedSince > limits.approvalGraceSeconds * 1000) {
				return { outcome: "blocked" };
			}
		} else {
			blockedSince = null;
		}

		await clock.sleep(POLL_MS, signal);
	}

	return { outcome: "timeout" };
};

export type ReviewReply =
	| { verdict: Verdict; summary: string; findings: string }
	| { error: string };

// The reviewer's final message, parsed; waits a little for an empty output to fill.
export const readReply = async (
	agents: Threads,
	threadId: string,
	clock: Clock,
	signal: AbortSignal,
): Promise<ReviewReply> => {
	const deadline = clock.now() + EMPTY_OUTPUT_GRACE_MS;

	for (;;) {
		const text = ((await agents.output(threadId)) ?? "").trim();

		if (text !== "" || clock.now() >= deadline) {
			const parsed = text === "" ? null : parseVerdict(text);

			if (!parsed) {
				return {
					error:
						text === ""
							? "the reviewer gave no answer"
							: "the reviewer gave no VERDICT line",
				};
			}

			const { summary, rest } = parseSummary(parsed.findings);

			return { verdict: parsed.verdict, summary, findings: rest };
		}

		await clock.sleep(2000, signal);
	}
};
