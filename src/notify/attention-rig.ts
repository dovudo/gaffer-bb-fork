import { openDatabase } from "../store/test-db.js";
import { createNotifier } from "./notifier.js";
import { type AskOf, type Message, NotifyMode } from "./types.js";

export const MIN = 60_000;
export const HOUR = 60 * MIN;

// A notifier on a fake clock with a recording sender, an ask per task and a reminder threshold (ADR 0074).
// Tests only.
export const attentionRig = () => {
	const db = openDatabase();
	const sent: Message[] = [];
	const state = {
		now: 10_000_000,
		mode: NotifyMode.Attention,
		fail: false,
		remindHours: 0,
		// The stage each task is in and the ask the plugin reads for it.
		stage: new Map<string, string>(),
		asks: new Map<string, AskOf>(),
	};
	const boot = () =>
		createNotifier({
			db,
			send: async (message) => {
				if (state.fail) {
					throw new Error("push down");
				}

				sent.push(message);
			},
			mode: async () => state.mode,
			now: () => state.now,
			warn: () => {},
			ask: (item) =>
				state.asks.get(item.taskId) ?? {
					ask: { question: "?", recommended: null, now: null },
					final: true,
				},
			remindAfterHours: async () => state.remindHours,
		});
	let notifier = boot();
	const pass = async () => {
		for (const [taskId, stage] of state.stage) {
			notifier.task({
				taskId,
				key: taskId.toUpperCase(),
				title: `title of ${taskId}`,
				stage,
				counter: 1,
				attention: stage !== "working" && stage !== "done",
				reason: null,
				selfHealing: false,
			});
		}

		await notifier.pass();
	};
	const after = async (ms: number) => {
		state.now += ms;
		await pass();
	};

	return {
		state,
		sent,
		pass,
		after,
		restart: () => {
			notifier = boot();
		},
	};
};
