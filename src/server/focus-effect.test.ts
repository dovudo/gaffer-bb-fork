import { describe, expect, it } from "vitest";
import { simDetail } from "../../test/sim/acceptall-detail.js";
import type { WriteResult } from "../board/ui.js";
import { BriefState } from "../store/brief-state.js";
import { action } from "../ui/decision-fixtures.js";
import { focusEffect } from "./focus-effect.js";
import type { EffectHandlers } from "./focus-types.js";

const detail = simDetail("TP-1", "needs_human", [], {
	state: BriefState.Failed,
	since: null,
	brief: null,
});

// The board handlers a stage action reaches, each call recorded; runAction refuses with a version conflict.
const handlers = () => {
	const calls: [string, unknown][] = [];
	const written =
		(name: string) =>
		async (input: unknown): Promise<WriteResult> => {
			calls.push([name, input]);

			return { ok: true, detail };
		};
	const fake: EffectHandlers = {
		approve: async (input) => {
			calls.push(["approve", input]);

			return { ...detail, paused: true };
		},
		requestChanges: async (input) => {
			calls.push(["requestChanges", input]);

			return detail;
		},
		rebuild: written("rebuild"),
		retry: written("retry"),
		cancel: written("cancel"),
		adopt: async (input) => {
			calls.push(["adopt", input]);

			return detail;
		},
		investigate: async (input) => {
			calls.push(["investigate", input]);

			return { threadId: "thr_1" };
		},
		markMerged: written("markMerged"),
		stop: written("stop"),
		runAction: async (input) => {
			calls.push(["runAction", input]);

			return {
				ok: false,
				conflict: { message: "moved on", version: 4 },
				detail,
			};
		},
	};

	return { calls, fake };
};

const task = {
	key: "TP-1",
	version: 3,
	actions: [
		action("rebuild", { builtIn: true }),
		action("backlog", { builtIn: true }),
		action("approve", { builtIn: true }),
		action("toReview"),
	],
};

describe("focusEffect", () => {
	it("runs a built-in action through its own handler and any other through runAction", async () => {
		const { calls, fake } = handlers();
		const run = focusEffect(fake, task);

		expect(await run("rebuild")).toBeNull();
		expect(await run("backlog")).toBeNull();
		expect(await run("toReview", "Готово")).toBe("moved on");
		expect(await run("approve")).toMatch(/паузе/);
		expect(calls).toEqual([
			["rebuild", { key: "TP-1", version: 3 }],
			["stop", { key: "TP-1", version: 3, to: "backlog" }],
			[
				"runAction",
				{ key: "TP-1", version: 3, effect: "toReview", comment: "Готово" },
			],
			["approve", { key: "TP-1" }],
		]);
	});

	it("says a thrown refusal in words", async () => {
		const { fake } = handlers();
		const run = focusEffect(
			{
				...fake,
				rebuild: async () => Promise.reject(new Error("Gaffer: busy")),
			},
			task,
		);

		expect(await run("rebuild")).toBe("Gaffer: busy");
	});
});
