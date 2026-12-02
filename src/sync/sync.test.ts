import { describe, expect, it } from "vitest";
import { fixtureIssues } from "../../test/fakes/linear.js";
import { syncDeps } from "../../test/fakes/sync-deps.js";
import { CommentKind, Priority, Stage, SyncStatus } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { FailureKind } from "./types.js";

const world = (issues = fixtureIssues()) => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "ExampleProject" });

	return { store, project, ...syncDeps(store, { issues }) };
};

const pending = (store: ReturnType<typeof openStore>) =>
	store.listSyncByStatus(SyncStatus.Pending).map((row) => row.externalId);

describe("a sync with Linear", () => {
	it("offers issues no task names, links those a task names, keeps dismissals", async () => {
		const w = world();

		w.store.createTask({
			projectId: w.project.id,
			title: "Old",
			description: "follows tra-102",
		});
		w.store.addSyncItem(
			{
				source: "linear",
				externalId: "TRA-103",
				remoteId: "x",
				url: "u",
				status: SyncStatus.Dismissed,
				taskId: null,
				item: "{}",
			},
			1,
		);

		const record = await w.service.run();

		expect(record.counts).toEqual({
			open: 6,
			created: 4,
			matched: 1,
			pending: 4,
			closed: 0,
		});
		expect(pending(w.store)).toEqual([
			"TRA-101",
			"TRA-104",
			"TRA-105",
			"TRA-106",
		]);
		expect(w.store.syncItem("linear", "TRA-102")?.status).toBe(
			SyncStatus.Linked,
		);
		expect(w.store.syncItem("linear", "TRA-103")?.status).toBe(
			SyncStatus.Dismissed,
		);

		const again = await w.service.run();

		expect(again.counts?.created).toBe(0);
	});

	it("puts an accepted suggestion in the backlog of the team's project with label, priority and link", async () => {
		const w = world();

		await w.service.run();

		const decided = await w.service.accept(["TRA-101"], null);
		const task = w.store.getTaskByKey(decided.accepted[0]?.key ?? "");

		expect(decided.failed).toEqual([]);
		expect(task).toMatchObject({
			title: "TRA-101: Sample issue 1",
			stage: Stage.Backlog,
			priority: Priority.High,
		});
		expect(task?.description).toContain(
			"Linear: [TRA-101](https://linear.app/example/issue/TRA-101/sample-issue-1)",
		);
		expect(w.store.listTaskLabels(task?.id ?? "")).toEqual(["linear"]);
		expect(w.service.linkOf(task?.id ?? "")).toEqual({
			identifier: "TRA-101",
			url: "https://linear.app/example/issue/TRA-101/sample-issue-1",
			stateName: "Backlog",
			closed: false,
		});
		expect(
			(await w.service.accept(["TRA-101"], null)).failed[0]?.message,
		).toContain("уже не ждёт");
	});

	it("asks for a project when the team has none, and takes all started ones into the one picked", async () => {
		const w = world();
		const other = w.store.createProject({ prefix: "OPS", name: "Ops" });

		w.deps.teamProjects = async () => "";
		await w.service.run();

		expect(
			(await w.service.accept(["TRA-101"], null)).failed[0]?.message,
		).toContain("выберите проект");

		const started = await w.service.acceptStarted(other.id);

		expect(started.accepted.map((item) => item.identifier)).toEqual([
			"TRA-106",
			"TRA-105",
			"TRA-103",
			"TRA-102",
		]);
		expect(pending(w.store)).toEqual(["TRA-101", "TRA-104"]);
	});

	it("dismisses for good and drops a pending suggestion Linear no longer lists as open", async () => {
		const w = world();

		await w.service.run();
		await w.service.dismiss(["TRA-104"]);
		w.linear.world.issues = w.linear.world.issues.filter(
			(issue) => issue.identifier !== "TRA-105",
		);
		await w.service.run();

		expect(pending(w.store)).toEqual([
			"TRA-101",
			"TRA-102",
			"TRA-103",
			"TRA-106",
		]);
		expect(w.store.syncItem("linear", "TRA-104")?.status).toBe(
			SyncStatus.Dismissed,
		);
	});

	it("notes once on a waiting task that its issue was closed in Linear, without moving it", async () => {
		const w = world();

		await w.service.run();

		const { accepted } = await w.service.accept(["TRA-101", "TRA-102"], null);
		const [waiting, moved] = accepted.map((item) =>
			w.store.getTaskByKey(item.key),
		);

		w.store.setStage(moved?.id ?? "", Stage.Building);

		for (const issue of w.linear.world.issues.slice(0, 2)) {
			issue.state = { name: "Done", type: "completed" };
		}

		expect((await w.service.run()).counts?.closed).toBe(2);
		await w.service.run();

		const notes = (taskId: string) =>
			w.store
				.listComments(taskId)
				.filter((comment) => comment.kind === CommentKind.System);

		expect(notes(waiting?.id ?? "").map((comment) => comment.body)).toEqual([
			expect.stringContaining("TRA-101 закрыта в Linear (Done)"),
		]);
		expect(notes(moved?.id ?? "")).toEqual([]);
		expect(w.store.getTaskById(waiting?.id ?? "")?.stage).toBe(Stage.Backlog);
		expect(w.service.linkOf(waiting?.id ?? "")?.closed).toBe(true);
		expect(
			w.linear.requests.filter((request) =>
				request.query.includes("GafferIssuesById"),
			),
		).toHaveLength(1);
	});

	it("records a missing key and leaves the store alone; the tick waits 30 minutes", async () => {
		const w = world();

		w.clock.key = null;
		w.service.tick();
		w.service.tick();
		await new Promise((resolve) => setTimeout(resolve, 0));

		const inbox = await w.service.inbox();

		expect(inbox.last?.failure?.kind).toBe(FailureKind.NoKey);
		expect(w.store.listSyncItems("linear")).toEqual([]);
		expect(w.linear.requests).toEqual([]);

		w.clock.key = "key";
		w.clock.now += 29 * 60_000;
		w.service.tick();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(w.linear.requests).toEqual([]);
		w.clock.now += 60_000;
		w.service.tick();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(w.linear.requests.length).toBe(1);
	});
});
