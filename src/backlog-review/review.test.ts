import { describe, expect, it } from "vitest";
import { days, reviewWorld } from "./review-world.js";
import { submitReport } from "./tool.js";
import { REVIEW_ROLE, ReviewMode } from "./types.js";

const keep = (key: string) => ({ key, verdict: "keep", why: "", evidence: "" });
const stale = (key: string) => ({
	key,
	verdict: "stale",
	why: "Работа уже сделана в другой задаче, проверка писем есть",
	evidence: "commit 1a2b3c adds scripts/mail-check.ts",
});

// One old task in TP, one fresh task in OPS: only TP is reviewed.
const oldBacklog = () => {
	const world = reviewWorld();
	const old = world.task(0, "Проверка писем", 9);
	const older = world.task(0, "Старый отчёт", 20);

	world.task(1, "Свежая задача", 0);

	return { ...world, old, older };
};

describe("the backlog review (ADR 0079)", () => {
	it("runs once a week on the first pass: one hidden thread per project with old backlog tasks", async () => {
		const world = oldBacklog();

		await world.tick();

		expect(world.fake.spawned).toHaveLength(1);
		expect(world.fake.spawned[0]).toMatchObject({
			hidden: true,
			metadata: { gafferRole: REVIEW_ROLE },
			worktreePath: "/repo",
		});
		expect(world.fake.spawned[0]?.prompt).toContain(`### ${world.older.key}:`);
		expect(world.fake.spawned[0]?.prompt).not.toContain("Свежая задача");

		submitReport(
			world.store,
			"thread-1",
			{ verdicts: [keep(world.old.key), keep(world.older.key)] },
			world.state.now,
		);
		world.task(0, "Ещё одна", 10);
		world.state.now += days(6);
		await world.tick();
		expect(world.fake.spawned).toHaveLength(1);
		expect(world.fake.archived).toContain("thread-1");

		world.state.now += days(1);
		await world.tick();
		expect(world.fake.spawned).toHaveLength(2);
	});

	it("starts nothing by itself when off, and still runs on «Проверить бэклог»", async () => {
		const world = oldBacklog();

		world.state.mode = ReviewMode.Off;
		await world.tick();
		expect(world.fake.spawned).toHaveLength(0);

		expect(await world.review.runNow()).toEqual({ started: 1, running: true });
		expect(await world.review.runNow()).toEqual({ started: 0, running: true });
		expect(world.fake.spawned).toHaveLength(1);
	});

	it("refuses a report that misses a task, is not plain Russian or names no duplicate; gives up on the third", async () => {
		const world = oldBacklog();

		await world.tick();

		const bad = {
			verdicts: [
				{
					...stale(world.old.key),
					why: "The work is done in scripts/mail-check.ts already",
				},
				{ ...stale("TP-99") },
			],
		};
		const first = submitReport(world.store, "thread-1", bad, world.state.now);

		expect(first.ok).toBe(false);
		expect(first.text).toContain(`${world.older.key}: no verdict`);
		expect(first.text).toContain("TP-99: not one of the tasks you were given");
		expect(first.text).toContain(`${world.old.key}.why`);

		const duplicate = {
			verdicts: [
				{ ...stale(world.old.key), verdict: "duplicate" },
				keep(world.older.key),
			],
		};

		expect(
			submitReport(world.store, "thread-1", duplicate, world.state.now).text,
		).toContain(".duplicateOf");
		expect(
			submitReport(world.store, "thread-1", bad, world.state.now).text,
		).toContain("given up");
		expect((await world.review.card()).failed).toEqual([
			{ prefix: "TP", error: expect.stringContaining("refused 3 times") },
		]);
		expect(
			submitReport(world.store, "other", bad, world.state.now).text,
		).toContain("not reviewing");
	});

	it("puts the tasks not kept on the Inbox card; «Закрыть» cancels with the review named, «Оставить» holds off 30 days", async () => {
		const world = oldBacklog();

		await world.tick();

		const report = {
			verdicts: [
				stale(world.old.key),
				{
					...stale(world.older.key),
					verdict: "duplicate",
					why: `Повторяет ${world.old.key} (проверка писем)`,
					duplicateOf: world.old.key,
				},
			],
		};

		expect(
			submitReport(world.store, "thread-1", report, world.state.now).ok,
		).toBe(true);

		const card = await world.review.card();

		expect(
			card.rows.map((row) => [row.key, row.verdict, row.duplicateOf]),
		).toEqual([
			[world.older.key, "duplicate", world.old.key],
			[world.old.key, "stale", null],
		]);
		expect(card.rows[1]?.why).toBe(stale("").why);

		expect(await world.review.close([world.old.id])).toEqual({
			closed: [world.old.key],
			failed: [],
		});
		expect(world.cancelled).toEqual([
			{
				taskId: world.old.id,
				comment: `Закрыта по проверке бэклога от 2026-11-20: ${stale("").why}`,
			},
		]);
		expect(world.review.keep([world.older.id])).toBe(1);
		expect((await world.review.card()).rows).toEqual([]);

		// The kept task is not looked at again for 30 days; the closed one never.
		const asked = (key: string) =>
			world.fake.spawned.filter((spawn) => spawn.prompt.includes(`### ${key}:`))
				.length;

		world.state.now += days(8);
		await world.tick();
		expect(asked(world.older.key)).toBe(1);

		world.state.now += days(23);
		await world.tick();
		expect(asked(world.older.key)).toBe(2);
		expect(asked(world.old.key)).toBe(1);
	});
});
