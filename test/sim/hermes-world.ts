import { ALL_TRACKER_ID } from "../../src/board/all-tracker.js";
import { createTask } from "../../src/board/create.js";
import {
	HERMES_PREFIX,
	type HermesAct,
	hermesClient,
	hermesService,
} from "../../src/hermes/index.js";
import { triageRunning } from "../../src/ui/index.js";
import { fakeHermes } from "../fakes/hermes-cli.js";
import { createE2e, MINUTE } from "./e2e-world.js";
import { triageHarness } from "./triage-world.js";

export const WAITING = "20261118_101500_a1b2c3";
export const WORKING = "20261118_120000_d4e5f6";
export const CLOSED = "20261117_090000_0a0b0c";

// Hermes inside Gaffer (ADR 0071) over the whole engine: the real store, projection, triage and board handlers
// with a fake core, and the Hermes plugin as its CLI behaves (test/fakes/hermes-cli.ts) on the world's clock.
export const hermesWorld = () => {
	const w = createE2e();
	const hermes = fakeHermes(() => w.world.now);
	const service = hermesService({
		store: w.store,
		engine: () => w.v.engine,
		client: hermesClient(hermes.cli),
		createTask: async (input) => {
			const detail = await createTask(w.boardPorts, {
				...input,
				status: "backlog",
			});
			const task = w.store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error("created task not found");
			}

			return { id: task.id, key: task.key };
		},
		now: () => w.world.now,
		// A wait for Hermes is time passing in the world.
		sleep: async (ms) => {
			w.world.now += ms;
		},
		warn: (message) => w.warns.push(message),
		changed: () => {},
	});

	w.v.engine.mirror = service.watch;
	w.boardPorts.hermes = service;
	triageHarness(w, { hermes: service.triage });

	const keyOf = (sessionId: string) => {
		const link = w.store.hermesBySession(sessionId);
		const task = link && w.store.getTaskById(link.taskId);

		if (!task) {
			throw new Error(`no task for ${sessionId}`);
		}

		return task.key;
	};
	const settled = async () => {
		await w.settle();
		await w.settle();
	};

	return {
		w,
		hermes,
		service,
		keyOf,
		stageOf: (sessionId: string) => w.stageOf(keyOf(sessionId)),
		card: (sessionId: string) => w.board.hermesGet({ key: keyOf(sessionId) }),
		// The task's row on the board of all projects.
		row: async (sessionId: string) => {
			const rows = await w.board.board({ trackerId: ALL_TRACKER_ID });

			return rows.find((row) => row.key === keyOf(sessionId));
		},
		hermesTasks: () =>
			w.store
				.listTasks()
				.filter(
					(task) =>
						task.projectId === w.store.getProjectByPrefix(HERMES_PREFIX)?.id,
				),
		// The click, then both halves to their end.
		triage: async () => {
			await w.board.triageStart();

			for (let turn = 0; turn < 500; turn += 1) {
				const run = await w.board.triageRun();

				if (!triageRunning(run)) {
					await settled();

					return run;
				}

				await new Promise((resolve) => setTimeout(resolve, 0));
			}

			throw new Error("the triage did not finish");
		},
		answer: async (
			sessionId: string,
			choices: Record<string, number>,
			text: string | null = null,
		) => {
			const done = await w.board.hermesAnswer({
				key: keyOf(sessionId),
				choices,
				text,
			});

			await settled();

			return done;
		},
		act: async (sessionId: string, act: HermesAct) => {
			const done = await w.board.hermesAct({ key: keyOf(sessionId), act });

			await settled();

			return done;
		},
		// A minute passes: the next pass reads the review again.
		minute: async () => {
			w.world.now += MINUTE + 1;
			await settled();
		},
	};
};

export type HermesWorld = ReturnType<typeof hermesWorld>;
