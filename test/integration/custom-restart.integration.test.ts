import type { ChildProcess } from "node:child_process";
import {
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { loadModules, startPostgres } from "../../src/core/index.js";
import { createStore, type Store } from "../../src/store/index.js";
import { migrations } from "../../src/store/sql.js";
import { customEdit } from "../fixtures/custom-spec.js";
import { kanban } from "../fixtures/spec-helpers.js";
import { type Control, controlSocket } from "../support/control-socket.js";
import { isolatedPostgres } from "../support/postgres.js";
import { ask, exited, forkWorker, killWorker } from "../support/worker-run.js";

// Records its step key, then waits on the control socket until the test releases it.
const SLOW = `import { appendFileSync } from "node:fs";
import { connect } from "node:net";
const dir = process.env.GAFFER_REPO_PATH + "/..";
appendFileSync(dir + "/starts.txt", process.env.GAFFER_STEP_KEY + "\\n");
connect(dir + "/control.sock").on("data", () => process.exit(0));
`;

let root = "";
let store: Store;
let control: Control;
let env: Record<string, string>;
let cleanup: () => Promise<void> = async () => {};
const live: ChildProcess[] = [];

const start = async (extra: Record<string, string> = {}) => {
	const child = await forkWorker({ ...env, ...extra });

	live.push(child);

	return child;
};

const coreIdOf = (reply: unknown) =>
	z.object({ coreTaskId: z.string() }).parse(reply).coreTaskId;
const stageOf = (reply: unknown) =>
	z.object({ task: z.object({ stageName: z.string() }) }).parse(reply).task
		.stageName;
const starts = async () =>
	(await readFile(path.join(root, "starts.txt"), "utf8").catch(() => ""))
		.split("\n")
		.filter(Boolean);
const customNotes = (taskId: string) =>
	store
		.listComments(taskId)
		.filter((comment) => comment.body.startsWith("Gaffer: custom"))
		.map((comment) => comment.body);

beforeAll(async () => {
	root = await realpath(await mkdtemp(path.join(tmpdir(), "gaffer-restart-")));
	await mkdir(path.join(root, "repo/.gaffer/effects"), { recursive: true });
	await writeFile(path.join(root, "repo/.gaffer/effects/lint.mjs"), SLOW);

	const storePath = path.join(root, "store.db");
	const db = new Database(storePath);

	for (const statement of migrations) {
		db.exec(statement);
	}

	store = createStore(db);
	const project = store.createProject({ prefix: "ABC", name: "Restart" });
	store.updateSettings(project.id, { repoPath: path.join(root, "repo") });
	store.addFlowVersion(project.id, JSON.stringify(customEdit(kanban())));

	const place = await isolatedPostgres();
	const { Postgres } = await loadModules(path.resolve("."));
	const postgres = await startPostgres(Postgres, place.place);
	control = await controlSocket(root);
	env = { STORE_PATH: storePath, DATABASE_URL: postgres.databaseUrl };
	cleanup = async () => {
		await control.stop();
		await postgres.stop();
		await place.remove();
	};
}, 120_000);

afterAll(async () => {
	await Promise.all(live.map((child) => killWorker(child)));
	await cleanup();
	await rm(root, { recursive: true, force: true });
}, 60_000);

describe("a custom step across a plugin process restart", () => {
	it("re-runs the script under the same key after a kill during the run", async () => {
		const task = store.createTask({
			projectId: store.listProjects()[0]?.id ?? "",
			title: "a",
		});
		const first = await start();
		const coreTaskId = coreIdOf(await ask(first, { lint: task.id }));
		const orphan = await control.connection(0);

		expect(await killWorker(first)).toBe("SIGKILL");
		expect(orphan.closed).toBe(false);

		const second = await start();
		const rerun = await control.connection(1);

		orphan.write("go");
		rerun.write("go");

		expect(stageOf(await ask(second, { settle: coreTaskId }))).toBe("review");

		const [once, again] = await starts();

		expect(once).toMatch(/:custom: script lint$/u);
		expect(again).toBe(once);
		expect(customNotes(task.id)).toEqual(["Gaffer: custom script lint passed"]);
		await killWorker(second);
	}, 180_000);

	it("does not re-run the script after a kill at the note, and writes the note once", async () => {
		const task = store.createTask({
			projectId: store.listProjects()[0]?.id ?? "",
			title: "b",
		});
		// Each earlier run left one start line and one control connection.
		const before = (await starts()).length;
		const crashing = await start({ CRASH_AT_NOTE: "1" });
		const coreTaskId = coreIdOf(await ask(crashing, { lint: task.id }));

		(await control.connection(before)).write("go");

		expect(await exited(crashing)).toBe("SIGKILL");
		expect(customNotes(task.id)).toEqual([]);

		const resumed = await start();

		expect(stageOf(await ask(resumed, { settle: coreTaskId }))).toBe("review");
		expect(await starts()).toHaveLength(before + 1);
		expect(customNotes(task.id)).toEqual(["Gaffer: custom script lint passed"]);
		await killWorker(resumed);
	}, 180_000);
});
