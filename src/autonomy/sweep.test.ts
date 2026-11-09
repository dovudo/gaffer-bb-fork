import { describe, expect, it } from "vitest";
import { createSweep } from "./sweep.js";

describe("sweep", () => {
	it("asks on the first pass and then every Nth, and escalates a wait once", async () => {
		const asked: string[] = [];
		const escalated: (string | null)[] = [];
		let waiting: { text: string | null } | null = { text: "Q?" };
		const sweep = createSweep({
			threads: {
				waiting: async (threadId) => {
					asked.push(threadId);

					return waiting;
				},
			},
			escalate: async (_threadId, text) => escalated.push(text),
			warn: () => {},
			every: 3,
		});

		for (let pass = 0; pass < 7; pass += 1) {
			sweep.building("thr-1");
			await sweep.pass();
		}

		expect(asked).toHaveLength(3);
		expect(escalated).toEqual(["Q?"]);

		// The wait ends and a new one begins: escalated again.
		waiting = null;
		for (let pass = 0; pass < 3; pass += 1) {
			sweep.building("thr-1");
			await sweep.pass();
		}
		waiting = { text: "Q2?" };
		for (let pass = 0; pass < 3; pass += 1) {
			sweep.building("thr-1");
			await sweep.pass();
		}

		expect(escalated).toEqual(["Q?", "Q2?"]);
	});

	it("reports a failing thread and goes on with the others", async () => {
		const warns: string[] = [];
		const escalated: string[] = [];
		const sweep = createSweep({
			threads: {
				waiting: async (threadId) => {
					if (threadId === "bad") {
						throw new Error("gone");
					}

					return { text: null };
				},
			},
			escalate: async (threadId) => escalated.push(threadId),
			warn: (message) => warns.push(message),
			every: 1,
		});

		sweep.building("bad");
		sweep.building("good");
		await sweep.pass();

		expect(warns).toEqual(["sweep of bad: Error: gone"]);
		expect(escalated).toEqual(["good"]);
	});
});
