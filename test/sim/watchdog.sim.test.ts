import { afterEach, describe, expect, it } from "vitest";
import { WatchdogMode } from "../../src/settings/index.js";
import {
	HOUR,
	MINUTE,
	type WatchdogWorld,
	watchdogWorld,
} from "./watchdog-world.js";

// The stuck-task watchdog (ADR 0086) over the projection, the observer, the sweep, the notifier and the
// lifecycle handlers: a running task with no sign of life for 4 h gets one nudge, and is parked for a person
// when it is still stuck 4 h after it. Checks run every hour; the first one an hour after the start.

let current: WatchdogWorld | undefined;

afterEach(() => current?.reset());

const start = (options?: Parameters<typeof watchdogWorld>[0]) => {
	current = watchdogWorld(options);

	return current;
};

const nudges = (w: WatchdogWorld, taskId: string) =>
	w
		.systemOf(taskId)
		.filter((body) => body.startsWith("Gaffer: ") && /ч/.test(body)).length;

const parked = (w: WatchdogWorld, coreTaskId: string) =>
	w.core(coreTaskId).stageName === "needs_human" &&
	(w.core(coreTaskId).data.reason ?? "").startsWith("Задача зависла");

// A building task, its first pass seen at t0 (the watchdog's first check is one interval later).
const silentBuild = async (w: WatchdogWorld) => {
	const built = await w.building();

	await w.pass();

	return built;
};

describe("watchdog: a silent builder", () => {
	it("nudges once after 4 h of silence, with no push; the agent's answer and finish end it", async () => {
		const w = start();
		const { task, coreTaskId, threadId } = await silentBuild(w);

		await w.hours(3);
		expect(w.sent).toEqual([]);

		await w.hours(1);
		expect(w.sent).toEqual([
			{
				threadId,
				text: "Gaffer: there has been no progress on this task for 4 h. Continue the work, or write here what is blocking you.",
			},
		]);
		expect(w.core(coreTaskId).stageName).toBe("building");
		expect(w.core(coreTaskId).data.stuckNudge?.visit).toBe(
			w.core(coreTaskId).enteredAt,
		);
		expect(w.systemOf(task.id).at(-1)).toMatch(
			/^Gaffer: задача 4 ч без движения в стадии building; агенту отправлено напоминание/,
		);
		await w.after(MINUTE);
		expect(w.pushed).toEqual([]);

		// The agent answers and finishes its turn: the stage completes as on any idle event.
		w.lastEvents.set(threadId, w.state.now);
		w.infos.set(threadId, { status: "idle", deleted: false });
		await w.handlers.idle(threadId);
		await w.pass();
		expect(w.core(coreTaskId).stageName).not.toBe("building");
		expect(parked(w, coreTaskId)).toBe(false);
	});

	it("parks the task with a Russian reason and one push when it is still stuck 4 h after the nudge", async () => {
		const w = start();
		const { task, coreTaskId } = await silentBuild(w);

		await w.hours(4);
		expect(w.sent).toHaveLength(1);

		await w.hours(3);
		expect(w.core(coreTaskId).stageName).toBe("building");

		await w.hours(1);
		expect(parked(w, coreTaskId)).toBe(true);
		expect(w.core(coreTaskId).data.reason).toBe(
			"Задача зависла: агент в стадии building молчит, напоминание не помогло (4 ч). Посмотрите поток агента и решите: продолжить, перезапустить или отменить.",
		);
		expect(
			w
				.systemOf(task.id)
				.filter((body) => body.startsWith("Gaffer: Задача зависла")),
		).toHaveLength(1);
		expect(w.sent).toHaveLength(1);

		await w.after(MINUTE);
		expect(w.pushed).toHaveLength(1);
		expect(w.pushed[0]?.title).toMatch(/^ABC-1/);
	});

	it("leaves a long build alone while its thread keeps writing events", async () => {
		const w = start();
		const { task, coreTaskId, threadId } = await silentBuild(w);

		for (let hour = 0; hour < 12; hour++) {
			w.lastEvents.set(threadId, w.state.now);
			await w.hours(1);
		}

		expect(w.sent).toEqual([]);
		expect(nudges(w, task.id)).toBe(0);
		expect(w.core(coreTaskId).stageName).toBe("building");
	});

	it("counts the agent's reply to the nudge as life: the park waits 4 h after the last event", async () => {
		const w = start();
		const { coreTaskId, threadId } = await silentBuild(w);

		await w.hours(4);
		w.state.now += 2 * HOUR;
		w.lastEvents.set(threadId, w.state.now);
		await w.pass();
		await w.hours(3);
		expect(w.core(coreTaskId).stageName).toBe("building");

		await w.hours(1);
		expect(parked(w, coreTaskId)).toBe(true);
		expect(w.sent).toHaveLength(1);
	});

	it("tries the message again on the next check when bb does not take it, without a mark", async () => {
		const w = start();
		const { task, coreTaskId } = await silentBuild(w);

		w.state.sendFails = true;
		await w.hours(4);
		expect(w.sent).toEqual([]);
		expect(w.core(coreTaskId).data.stuckNudge ?? null).toBeNull();
		expect(nudges(w, task.id)).toBe(0);
		expect(w.warns.some((line) => line.includes("bb is not answering"))).toBe(
			true,
		);

		w.state.sendFails = false;
		await w.hours(1);
		expect(w.sent).toHaveLength(1);
		expect(w.core(coreTaskId).stageName).toBe("building");
	});

	it("an idle event during the nudge completes the stage, and the old mark parks nothing later", async () => {
		const w = start();
		const { coreTaskId, threadId } = await silentBuild(w);
		const send = w.threads.send;

		w.threads.send = async (id, text) => {
			await send(id, text);
			w.infos.set(threadId, { status: "idle", deleted: false });
			await w.handlers.idle(threadId);
		};
		await w.hours(4);
		w.threads.send = send;

		expect(w.core(coreTaskId).stageName).not.toBe("building");
		expect(w.core(coreTaskId).data.stuckNudge?.visit).not.toBe(
			w.core(coreTaskId).enteredAt,
		);

		// verify now hangs: the new visit gets its own nudge first, not a park on the old mark.
		await w.hours(4);
		expect(w.core(coreTaskId).stageName).toBe("verifying");
		expect(parked(w, coreTaskId)).toBe(false);
		expect(w.core(coreTaskId).data.stuckNudge?.visit).toBe(
			w.core(coreTaskId).enteredAt,
		);
	});
});

describe("watchdog: threads that ended, effects that hang, stages that idle", () => {
	it("hands a builder thread in error to its failed handler: the stage completes", async () => {
		const w = start();
		const { task, coreTaskId, threadId } = await silentBuild(w);

		w.infos.set(threadId, { status: "error", deleted: false });
		await w.hours(4);

		expect(w.sent).toEqual([]);
		expect(w.core(coreTaskId).stageName).not.toBe("building");
		expect(
			w
				.systemOf(task.id)
				.some((body) => body.includes("агент задачи остановился")),
		).toBe(true);
	});

	it("treats a deleted builder thread as ended too", async () => {
		const w = start();
		const { coreTaskId, threadId } = await silentBuild(w);

		w.infos.set(threadId, { status: "idle", deleted: true });
		await w.hours(4);

		expect(w.sent).toEqual([]);
		expect(w.core(coreTaskId).stageName).not.toBe("building");
	});

	it("comments on an effect that runs for 4 h, then stops it and parks the task 4 h later", async () => {
		const w = start();
		const { task, coreTaskId, threadId } = await silentBuild(w);

		// The builder finished; verify started and never ends (the fake core leaves it running).
		w.infos.set(threadId, { status: "idle", deleted: false });
		await w.handlers.idle(threadId);
		await w.pass();
		const verifying = { effectName: w.core(coreTaskId).effectName };
		expect(verifying.effectName).toBe("verify");

		await w.hours(4);
		expect(w.core(coreTaskId).effectName).toBe(verifying.effectName);
		expect(w.systemOf(task.id).at(-1)).toMatch(
			new RegExp(`^Gaffer: шаг «${verifying.effectName}» идёт уже 4 ч`),
		);

		await w.hours(4);
		expect(parked(w, coreTaskId)).toBe(true);
		expect(w.core(coreTaskId).data.reason).toMatch(
			new RegExp(
				`шаг «${verifying.effectName}» шёл без результата, Gaffer его остановил`,
			),
		);
		expect(w.sent).toEqual([]);
	});

	it("parks an idle machine stage (nothing runs, no builder) after a comment", async () => {
		const w = start();
		const { coreTaskId } = await silentBuild(w);

		// verifying with nothing running: an effect that ended without moving the task.
		w.fake.enter(coreTaskId, "verifying");
		w.fake.hooks.finish(coreTaskId);
		await w.pass();

		await w.hours(4);
		expect(w.core(coreTaskId).stageName).toBe("verifying");
		await w.hours(4);
		expect(parked(w, coreTaskId)).toBe(true);
	});
});

describe("watchdog: what it never touches", () => {
	it.each(["review", "needs_human", "todo", "backlog", "done", "canceled"])(
		"leaves a task in %s alone for 12 h",
		async (stage) => {
			const w = start();
			const { task, coreTaskId } = await silentBuild(w);

			w.fake.enter(coreTaskId, stage);
			w.fake.hooks.finish(coreTaskId);
			await w.pass();
			const before = w.core(coreTaskId).counter;

			await w.hours(12);
			expect(w.core(coreTaskId).counter).toBe(before);
			expect(w.core(coreTaskId).stageName).toBe(stage);
			expect(nudges(w, task.id)).toBe(0);
			expect(w.sent).toEqual([]);
		},
	);

	it("leaves a project with the watchdog off alone", async () => {
		const w = start();
		const { task, coreTaskId } = await silentBuild(w);

		w.store.updateSettings(task.projectId, { watchdog: WatchdogMode.Off });
		await w.hours(12);

		expect(w.sent).toEqual([]);
		expect(nudges(w, task.id)).toBe(0);
		expect(w.core(coreTaskId).stageName).toBe("building");
	});

	it("leaves a builder that waits on an interaction to the ask path (ADR 0045)", async () => {
		const w = start();
		const { threadId } = await silentBuild(w);

		w.waitings.set(threadId, "May I push?");
		await w.hours(8);

		expect(w.sent).toEqual([]);
	});
});

describe("watchdog: restarts, replays and races", () => {
	it("never nudges twice in one visit across a restart: the mark is in the task's data", async () => {
		const w = start();
		const { coreTaskId } = await silentBuild(w);

		await w.hours(4);
		expect(w.sent).toHaveLength(1);

		w.restart();
		await w.pass();
		await w.hours(4);

		expect(w.sent).toHaveLength(1);
		expect(parked(w, coreTaskId)).toBe(true);
	});

	it("does nothing more on a replayed pass at the same time", async () => {
		const w = start();
		const { task } = await silentBuild(w);

		await w.hours(4);
		await w.pass();
		await w.pass();

		expect(w.sent).toHaveLength(1);
		expect(nudges(w, task.id)).toBe(1);
	});

	it("a move in the stage resets the clock: the counter moved under the watchdog's eyes", async () => {
		const w = start();
		const { coreTaskId } = await silentBuild(w);

		await w.hours(3);
		await w.engine.core.call(coreTaskId, "block", {});
		w.fake.hooks.finish(coreTaskId);
		w.fake.enter(coreTaskId, "building");
		w.fake.hooks.finish(coreTaskId);
		await w.pass();
		await w.hours(3);

		expect(w.sent).toEqual([]);
	});

	it("a person's click just before the park wins: the park is refused and the reason restored", async () => {
		const w = start();
		const { task, coreTaskId } = await silentBuild(w);

		await w.hours(7);
		w.fake.hooks.onBeforeCall(async (id, effect) => {
			if (id === coreTaskId && effect === "block") {
				w.fake.enter(coreTaskId, "review");
			}
		});
		await w.hours(1);
		w.fake.hooks.onBeforeCall(undefined);

		expect(w.core(coreTaskId).stageName).toBe("review");
		expect(w.core(coreTaskId).data.reason ?? null).toBeNull();
		expect(
			w.systemOf(task.id).some((body) => body.includes("Задача зависла")),
		).toBe(false);
	});
});
