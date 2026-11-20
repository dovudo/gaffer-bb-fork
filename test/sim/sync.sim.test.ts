import { afterEach, describe, expect, it } from "vitest";
import { CommentKind } from "../../src/store/index.js";
import { FailureKind } from "../../src/sync/index.js";
import { triageLine } from "../../src/ui/index.js";
import { TEST_KEY } from "../fakes/linear.js";
import { syncWorld } from "./sync-world.js";

type World = ReturnType<typeof syncWorld>;
let current: World | null = null;
const start = (count = 5) => {
	current = syncWorld(count);

	return current;
};

afterEach(() => {
	current?.w.cleanup?.();
	current = null;
});

// Five open issues: TRA-102 is named by a task already, TRA-103 was dismissed before.
const seeded = async () => {
	const s = start();
	const only103 = s.linear.world.issues;

	s.linear.world.issues = only103.filter(
		(issue) => issue.identifier === "TRA-103",
	);
	await s.w.board.inboxSync();
	await s.w.board.inboxDismiss({ identifiers: ["TRA-103"] });
	s.linear.world.issues = only103;
	await s.w.board.create({
		tracker: s.w.project.id,
		title: "TRA-102: started here before",
	});

	return s;
};

describe("Sync boards over the engine (ADR 0073)", () => {
	it("brings 5 issues as 3 suggestions; an accepted one is a backlog task and is never offered again", async () => {
		const s = await seeded();
		const inbox = await s.w.board.inboxSync();

		expect(inbox.items.map((item) => item.identifier)).toEqual([
			"TRA-105",
			"TRA-104",
			"TRA-101",
		]);
		expect(inbox.last?.counts).toMatchObject({
			open: 5,
			created: 3,
			matched: 1,
			pending: 3,
		});
		expect(inbox.items[0]).toMatchObject({
			source: "linear",
			stateName: "In Progress",
			project: { prefix: "ABC" },
		});

		const decided = await s.w.board.inboxAccept({
			identifiers: ["TRA-101"],
			projectId: null,
		});
		const key = decided.accepted[0]?.key ?? "";

		await s.w.settle();
		expect(s.w.stageOf(key)).toBe("backlog");
		expect(await s.row(key)).toMatchObject({
			title: "TRA-101: Sample issue 1",
			labels: ["linear"],
			priority: "high",
			linear: { identifier: "TRA-101", stateName: "Backlog", closed: false },
		});
		expect((await s.w.board.task({ key })).linear?.identifier).toBe("TRA-101");

		expect(await s.pending()).toEqual(["TRA-105", "TRA-104"]);
		await s.w.board.inboxSync();
		expect(await s.pending()).toEqual(["TRA-105", "TRA-104"]);
		expect(
			s.w.store.listTasks().filter((task) => task.title.startsWith("TRA-101")),
		).toHaveLength(1);
	});

	it("runs with the triage button and adds its part to the header line", async () => {
		const s = await seeded();
		const run = await s.triage();

		expect(run?.linear).toMatchObject({
			phase: "done",
			created: 3,
			pending: 3,
		});
		expect(triageLine(run)).toContain("Linear: 3 ждут (3 новых)");
		expect(await s.pending()).toHaveLength(3);
	});

	it.each([
		[
			"no key",
			(s: World) => {
				s.key.value = null;
			},
			FailureKind.NoKey,
		],
		[
			"key refused",
			(s: World) => {
				s.linear.world.answer = { status: 401, text: "{}" };
			},
			FailureKind.Refused,
		],
		[
			"rate limit",
			(s: World) => {
				s.linear.world.answer = { status: 429, text: "" };
			},
			FailureKind.RateLimited,
		],
		[
			"network",
			(s: World) => {
				s.linear.world.throws = new Error("ENOTFOUND");
			},
			FailureKind.Network,
		],
	])(
		"keeps the Inbox as it was when Linear fails: %s",
		async (_name, fail, kind) => {
			const s = await seeded();

			await s.w.board.inboxSync();
			fail(s);

			const inbox = await s.w.board.inboxSync();

			expect(inbox.last?.failure?.kind).toBe(kind);
			expect(JSON.stringify(inbox)).not.toContain(TEST_KEY);
			expect(inbox.items).toHaveLength(3);
		},
	);

	it("skips the Linear half of the triage without a key, and says so", async () => {
		const s = await seeded();

		s.key.value = null;

		const run = await s.triage();

		expect(run?.linear?.phase).toBe("skipped");
		expect(triageLine(run)).toContain("Linear пропущен: Linear не подключён");
		expect(s.linear.requests).toHaveLength(1);
	});

	it("makes one task from two clicks at once, and from a click during a sync", async () => {
		const s = await seeded();

		await s.w.board.inboxSync();

		const [first, second] = await Promise.all([
			s.w.board.inboxAccept({ identifiers: ["TRA-104"], projectId: null }),
			s.w.board.inboxAccept({ identifiers: ["TRA-104"], projectId: null }),
		]);

		expect(first.accepted.length + second.accepted.length).toBe(1);
		expect(second.failed[0]?.message ?? first.failed[0]?.message).toMatch(
			/уже/,
		);

		await Promise.all([
			s.w.board.inboxSync(),
			s.w.board.inboxAccept({ identifiers: ["TRA-105"], projectId: null }),
		]);
		await s.w.board.inboxSync();
		expect(
			s.w.store.listTasks().filter((task) => /^TRA-10[45]/.test(task.title)),
		).toHaveLength(2);
		expect(await s.pending()).toEqual(["TRA-101"]);
	});

	it("offers nothing again after a restart, and the dismissed one even when it changes in Linear", async () => {
		const s = await seeded();

		await s.w.board.inboxSync();
		s.restart();

		const dismissed = s.linear.world.issues.find(
			(issue) => issue.identifier === "TRA-103",
		);

		if (dismissed) {
			dismissed.updatedAt = "2026-11-20T00:00:00.000Z";
			dismissed.title = "Renamed";
		}

		const inbox = await s.w.board.inboxSync();

		expect(inbox.last?.counts?.created).toBe(0);
		expect(inbox.items.map((item) => item.identifier)).toEqual([
			"TRA-105",
			"TRA-104",
			"TRA-101",
		]);
	});

	it("notes on a waiting task that Linear closed its issue, and does not move it", async () => {
		const s = await seeded();

		await s.w.board.inboxSync();

		const { accepted } = await s.w.board.inboxAccept({
			identifiers: ["TRA-101"],
			projectId: null,
		});
		const key = accepted[0]?.key ?? "";
		const issue = s.linear.world.issues.find(
			(item) => item.identifier === "TRA-101",
		);

		if (issue) {
			issue.state = { name: "Canceled", type: "canceled" };
		}

		await s.w.board.inboxSync();
		await s.w.board.inboxSync();
		await s.w.settle();

		const notes = s.w
			.systemOf(key)
			.filter((body) => body.includes("закрыта в Linear"));

		expect(notes).toHaveLength(1);
		expect(s.w.stageOf(key)).toBe("backlog");
		expect((await s.row(key))?.linear).toMatchObject({
			closed: true,
			stateName: "Canceled",
		});
		expect(
			s.w
				.commentsOf(key)
				.filter((comment) => comment.kind === CommentKind.System),
		).toHaveLength(1);
	});

	it("syncs in the background from the engine's pass at most every 30 minutes", async () => {
		const s = start();

		await s.w.settle();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(s.openRequests()).toBe(1);
		expect(await s.pending()).toHaveLength(5);

		s.w.world.now += 10 * 60_000;
		await s.w.settle();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(s.openRequests()).toBe(1);

		s.w.world.now += 21 * 60_000;
		await s.w.settle();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(s.openRequests()).toBe(2);
	});
});
