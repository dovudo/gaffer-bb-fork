import path from "node:path";
import Database from "better-sqlite3";
import { z } from "zod";
import type { Core } from "../../src/core/index.js";
import { loadModules } from "../../src/core/index.js";
import { enginePlugin, ensureCoreTask } from "../../src/engine/index.js";
import { createStore } from "../../src/store/index.js";
import { fakeThreads } from "../../src/threads/index.js";
import { settleCore, startWithLockRetry } from "./worker-core.js";

// A plugin process for the restart test: the production engine over the shared SQLite file and
// the test's Postgres. With CRASH_AT_NOTE=1 it SIGKILLs itself just before writing the custom
// effect's note. Messages: { lint: taskId } → { coreTaskId }; { settle: coreTaskId } → the task.
const env = z
	.object({
		STORE_PATH: z.string(),
		DATABASE_URL: z.string(),
		CRASH_AT_NOTE: z.string().optional(),
	})
	.parse(process.env);
const base = createStore(new Database(env.STORE_PATH));
const store = {
	...base,
	addComment: (input: unknown) => {
		const note = z.object({ body: z.string() }).safeParse(input);

		if (
			env.CRASH_AT_NOTE === "1" &&
			note.data?.body.startsWith("Gaffer: custom ")
		) {
			process.kill(process.pid, "SIGKILL");
		}

		return base.addComment(input);
	},
};
const modules = await loadModules(path.resolve("."));
const plugin = enginePlugin(
	{
		publish: () => {},
		warn: (message) => process.stderr.write(`${message}\n`),
		sourcePath: async () => null,
		stopSignal: () => new AbortController().signal,
		threads: fakeThreads().threads,
	},
	store,
	async (): Promise<Core> => modules.core,
);
const core = await plugin.load();

await startWithLockRetry(core, env.DATABASE_URL);

const engine = await plugin.build();
const message = z.union([
	z.object({ lint: z.string() }),
	z.object({ settle: z.string() }),
]);

process.on("message", async (raw) => {
	const parsed = message.parse(raw);

	if ("lint" in parsed) {
		const coreTaskId = await ensureCoreTask(engine, parsed.lint);

		await settleCore(engine, coreTaskId, () => true);
		await engine.core.call(coreTaskId, "toLint");
		process.send?.({ coreTaskId });
		return;
	}

	process.send?.({
		task: await settleCore(
			engine,
			parsed.settle,
			(task) => task.stageName === "review",
		),
	});
});

process.send?.({ ready: true });
