import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { draftOf } from "../../src/contract/fixtures.js";
import { saveDraft } from "../../src/contract/index.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import { type Submitted, submitVerdict } from "../../src/evaluator/index.js";
import { createE2e, type E2e, MINUTE } from "./e2e-world.js";

export const OPS_V4 = new URL(
	"../../flows-proposed/ops.v4.flow.json",
	import.meta.url,
);

export const CLAIM_V8 = new URL(
	"../../flows-proposed/claude-sol.v8.flow.json",
	import.meta.url,
);

// What an evaluator thread reports when it first runs: a report, or a function that makes it at that moment
// (so a wait can name a time relative to the world's clock).
export type Report = unknown | (() => unknown);

export type WaitWorld = {
	w: E2e;
	key: string;
	// The reports the next evaluator threads give, one per thread, in order.
	verdicts: Report[];
	// What the tool answered to each of them.
	answers: Submitted[];
	// Runs right after the tool took a report: time that passes while the evaluator was still working.
	afterVerdict: { run: (() => void) | null };
	// A person's click on an action of the pinned flow, then the engine settles.
	click: (effect: string) => Promise<{ ok: boolean }>;
	// The builder ends its turn (the idle event), then the engine settles.
	built: () => Promise<void>;
};

// A wait that ends this long after the world's now.
export const later = (w: E2e, ms: number) =>
	new Date(w.world.now + ms).toISOString();

export const waitReport = (
	w: E2e,
	ms: number,
	waitFor = "ready.txt holds ok",
	over: Record<string, unknown> = {},
) =>
	reportOf(["passed", "pending"], {
		verdict: "wait",
		waitUntil: later(w, ms),
		waitFor,
		...over,
	});

export const doneReport = () => reportOf(["passed", "passed"]);

// The builder's PROGRESS.md in the task's working directory, as the evaluator's effect reads it (ADR 0056).
export const writeProgress = (w: E2e, key: string, text: string) => {
	const directory = w.dataOf(key).worktreePath;

	if (!directory) {
		throw new Error(`${key} has no working directory`);
	}

	mkdirSync(directory, { recursive: true });
	writeFileSync(join(directory, "PROGRESS.md"), text);
};

export const CLEAN_PROGRESS =
	"Round 1: working on c1, c2\n\n## Done\nwrote ready.txt\n\n## Needs owner\nnone\n";

// The operations flow v4 over the whole engine (store, projection, effects, lifecycle) with a fake core and
// fake bb threads; the evaluator threads answer with the scripted reports through the real tool. The waker
// runs on the world's clock, which only `w.time` moves.
export const waitWorld = async (
	options: {
		flow?: URL;
		settings?: Record<string, unknown>;
		contract?: boolean;
	} = {},
): Promise<WaitWorld> => {
	const w = createE2e({
		flow: options.flow ?? OPS_V4,
		settings: { delivery: "merge", autoApprove: "off", ...options.settings },
	});

	w.v.engine.wake = { now: () => w.world.now };
	// The notifier only records where tasks stand on its first pass; start from an empty board.
	await w.pass();

	const key = w.task("Create ready.txt").key;

	if (options.contract !== false) {
		const saved = saveDraft(w.store, w.taskOf(key).id, draftOf());

		if (!saved.ok) {
			throw new Error(saved.errors.join("; "));
		}
	}

	const verdicts: Report[] = [];
	const answers: Submitted[] = [];
	const afterVerdict: WaitWorld["afterVerdict"] = { run: null };
	const get = w.agents.get;

	w.agents.get = async (threadId) => {
		const info = await get(threadId);
		const input = w.fake.spawned[Number(threadId.replace("thread-", "")) - 1];

		if (input?.title.startsWith("Evaluate ") && info.status === "active") {
			const next = verdicts.shift();

			if (next !== undefined) {
				const report = typeof next === "function" ? next() : next;

				answers.push(submitVerdict(w.store, threadId, report, w.world.now));
				afterVerdict.run?.();
			}

			const stored = w.fake.infos.get(threadId);

			if (stored) {
				stored.status = "idle";
			}
		}

		return w.fake.infos.get(threadId) ?? info;
	};

	const click = async (effect: string) => {
		try {
			await w.board.runAction({ key, version: 1, effect });
			await w.settle();

			return { ok: true };
		} catch {
			await w.settle();

			return { ok: false };
		}
	};

	return {
		w,
		key,
		verdicts,
		answers,
		afterVerdict,
		click,
		built: () => w.agentIdle(key, 1000),
	};
};

export { MINUTE };
