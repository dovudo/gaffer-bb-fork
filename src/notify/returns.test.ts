import { describe, expect, it } from "vitest";
import type { Seen } from "./notifier.js";
import { createReturnPush, type ReturnRef } from "./returns.js";
import { type Message, NotifyMode } from "./types.js";

const WINDOW = 60_000;
const seen = (taskId: string, key: string, stage = "building"): Seen => ({
	taskId,
	key,
	title: key,
	stage,
	counter: 1,
	attention: false,
	reason: null,
	selfHealing: false,
});
const ref = (taskId: string, returns: number, at = 0): ReturnRef => ({
	taskId,
	reason: "AI review не пройден",
	round: returns + 1,
	maxRounds: 6,
	returns,
	returnedAt: at,
	pushedAt: null,
});

const rig = (refs: ReturnRef[], fail = false) => {
	const sent: Message[] = [];
	let now = 0;
	const push = createReturnPush({
		feed: {
			list: () => refs,
			pushed: (taskIds, at) => {
				for (const item of refs) {
					if (taskIds.includes(item.taskId)) {
						item.pushedAt = at;
					}
				}
			},
		},
		send: async (message) => {
			if (fail) {
				throw new Error("down");
			}

			sent.push(message);
		},
		now: () => now,
		warn: () => {},
		windowMs: WINDOW,
	});

	return { sent, push, at: (time: number) => (now = time) };
};

describe("the push of returns to work (ADR 0083)", () => {
	it("is silent on a first return, and pushes the second ones once, together, after the window", async () => {
		const r = rig([ref("t1", 1), ref("t2", 2), ref("t3", 3)]);
		const tasks = [seen("t1", "A-1"), seen("t2", "A-2"), seen("t3", "A-3")];

		r.at(WINDOW - 1);
		await r.push(tasks, NotifyMode.Attention);
		expect(r.sent).toEqual([]);

		r.at(WINDOW);
		await r.push(tasks, NotifyMode.Attention);
		await r.push(tasks, NotifyMode.Attention);

		expect(r.sent).toHaveLength(1);
		expect(r.sent[0]?.title).toBe("Вернулись в работу: A-2, A-3");
		expect(r.sent[0]?.body).toContain("A-2: не прошла проверку перед Review");
	});

	it("sends nothing when off, for a closed task, or for a task the pass did not see", async () => {
		const r = rig([ref("t1", 2), ref("t2", 2)]);

		r.at(WINDOW);
		await r.push([seen("t1", "A-1")], NotifyMode.Off);
		await r.push([seen("t1", "A-1", "done")], NotifyMode.All);

		expect(r.sent).toEqual([]);
	});

	it("tries a failed send again one window later", async () => {
		const refs = [ref("t1", 2)];
		const r = rig(refs, true);

		r.at(WINDOW);
		await r.push([seen("t1", "A-1")], NotifyMode.Attention);
		expect(refs[0]?.pushedAt).toBeNull();
	});
});
