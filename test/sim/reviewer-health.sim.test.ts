import { afterEach, describe, expect, it } from "vitest";
import { aiReviewEffectWith } from "../../src/effects/ai-review.js";
import { aiReviewParams } from "../../src/effects/params.js";
import { StageName } from "../../src/flow/index.js";
import type { Message } from "../../src/notify/index.js";
import {
	createReviewerHealth,
	HOLD_MS,
	KV_KEY,
} from "../../src/reviewer-health/index.js";
import { outageRetry } from "../../src/ui/needs-you-ask.js";
import { fakeContext } from "../fakes/context.js";
import {
	createWorld,
	reviewClock,
	type Script,
	type World,
} from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const AUTH =
	"Provider authorization failed — Your access token could not be refreshed. Please log out and sign in again.";

// The review world with the reviewer health service on an in-memory KV and a recording push.
const setup = async () => {
	const w = await createWorld();
	current = w;
	const values = new Map<string, unknown>();
	const pushes: Message[] = [];
	let now = 1_000_000;
	const health = createReviewerHealth({
		kv: {
			get: async (key) => values.get(key),
			set: async (key, value) => {
				values.set(key, value);
			},
		},
		threads: w.threads,
		send: async (message) => {
			pushes.push(message);
		},
		pushOn: async () => true,
		hostNames: async () => new Map(),
		clock: { now: () => now, sleep: async () => {} },
		warn: () => {},
	});

	w.effectPorts.reviewers = health.port;
	w.core.effectName = "build";
	await w.settle();

	const review = async (scripts: Script[] = [{}]) => {
		const effect = aiReviewEffectWith(reviewClock(w, scripts))(
			w.effectPorts,
			aiReviewParams.parse({ pass: "review", fail: "building" }),
		);
		const context = fakeContext(w.core.data);
		const result = await effect.run({
			...context,
			task: { ...context.task, stageName: "ai_review" },
		});

		return { result, data: result.data?.(w.core.data) };
	};
	const codexStarts = () =>
		w.spawned.filter((input) => input.preset.providerId === "codex").length;
	const failCodexStart = () => {
		const spawn = w.threads.spawn;

		w.threads.spawn = async (input) => {
			if (input.preset.providerId === "codex") {
				// Counted as an attempt, then refused like an unauthorised provider.
				w.spawned.push(input);
				throw new Error(AUTH);
			}

			return spawn(input);
		};

		return () => {
			w.threads.spawn = spawn;
		};
	};

	return {
		w,
		health,
		pushes,
		values,
		review,
		codexStarts,
		failCodexStart,
		later: (ms: number) => {
			now += ms;
		},
	};
};

describe("a reviewer that is down (ADR 0076)", () => {
	it("is recorded, pushed once, and not started again within the hold", async () => {
		const { review, codexStarts, failCodexStart, health, pushes } =
			await setup();

		failCodexStart();
		expect((await review()).result.goto).toBe("review");
		expect(codexStarts()).toBe(1);

		const [down] = (await health.view()).down;

		expect(down).toMatchObject({
			provider: "codex",
			model: "gpt-6.1-sol",
			count: 1,
			error: AUTH,
			place: { bbProjectId: expect.any(String) },
		});
		expect(pushes).toHaveLength(1);
		expect(pushes[0]?.body).toContain("не авторизован");
		expect(pushes[0]?.body).toContain("codex login");

		// The next review goes straight to the fallback: no codex thread, and the comment says why.
		const second = await review();

		expect(second.result.goto).toBe("review");
		expect(codexStarts()).toBe(1);
		expect(pushes).toHaveLength(1);
	});

	it("is probed again by the first review after the hold; a success clears it", async () => {
		const { review, codexStarts, failCodexStart, health, later } =
			await setup();
		const restore = failCodexStart();

		await review();
		restore();
		later(HOLD_MS + 1);
		await review([{}]);

		expect(codexStarts()).toBe(2);
		expect((await health.view()).down).toEqual([]);
	});

	it("records the first line of a thread that ended as an error", async () => {
		const { review, health } = await setup();

		await review([
			{ becomes: "error", output: `${AUTH}\nstack trace` },
			{ output: "SUMMARY: ok\nVERDICT: PASS" },
		]);

		expect((await health.view()).down[0]?.error).toBe(AUTH);
	});

	it("pushes a second time only after a day, never in between", async () => {
		const { review, failCodexStart, pushes, later, health } = await setup();

		failCodexStart();
		await review();
		later(HOLD_MS + 1);
		await review();
		expect(pushes).toHaveLength(1);
		expect((await health.view()).down[0]?.count).toBe(2);

		later(24 * 60 * 60_000);
		health.tick();
		await new Promise((resolve) => setTimeout(resolve, 0));
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(pushes).toHaveLength(2);
		expect(pushes[1]?.title).toContain("сутки");
	});

	it("both down: the review parks as an outage Gaffer retries by itself", async () => {
		const { review, w, health } = await setup();

		w.threads.spawn = async () => {
			throw new Error(AUTH);
		};

		const { result, data } = await review();

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(outageRetry(data?.reason ?? "")?.effect).toBe("aiRetry");
		expect((await health.view()).down).toHaveLength(2);

		// While both are held, the retry is still an outage, without starting a thread.
		const again = await review();

		expect(outageRetry(again.data?.reason ?? "")?.effect).toBe("aiRetry");
	});

	it("«Проверить снова» probes now: a reviewer that answers is cleared", async () => {
		const { review, failCodexStart, health, w } = await setup();
		const restore = failCodexStart();

		await review();
		restore();

		// The probe thread goes idle at once.
		const spawn = w.threads.spawn;

		w.threads.spawn = async (input) => {
			const id = await spawn(input);
			const info = w.infos.get(id);

			if (info) {
				info.status = "idle";
			}

			return id;
		};

		expect((await health.probe()).down).toEqual([]);
		expect(w.spawned.at(-1)?.title).toContain("reviewer check");
	});

	it("an unreadable KV value reads as nobody down", async () => {
		const { values, health } = await setup();

		values.set(KV_KEY, { nonsense: true });

		expect((await health.view()).down).toEqual([]);
	});
});
