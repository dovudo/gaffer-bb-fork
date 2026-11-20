import { ALL_TRACKER_ID } from "../../src/board/all-tracker.js";
import { createTask } from "../../src/board/create.js";
import {
	linearClient,
	type SyncDeps,
	syncService,
} from "../../src/sync/index.js";
import { triageRunning } from "../../src/ui/index.js";
import { fakeLinear, fixtureIssues, TEST_KEY } from "../fakes/linear.js";
import { createE2e } from "./e2e-world.js";
import { triageHarness } from "./triage-world.js";

// Sync boards (ADR 0073) over the whole engine: the real store, projection, board handlers and triage with a
// fake core, and Linear over the fake HTTP answering from the sanitized fixture. The team TRA maps to the
// world's project ABC. `key` null is a missing key file.
export const syncWorld = (issueCount = 5) => {
	const w = createE2e();
	const linear = fakeLinear(fixtureIssues().slice(0, issueCount));
	const key: { value: string | null } = { value: TEST_KEY };
	const kv = new Map<string, unknown>();
	const deps: SyncDeps = {
		store: w.store,
		linear: linearClient(linear.http, async () => key.value),
		kv: {
			get: async <T>(name: string) => kv.get(name) as T | undefined,
			set: async (name, value) => {
				kv.set(name, structuredClone(value));
			},
		},
		teamProjects: async () => "TRA=ABC",
		createTask: async (input) => {
			const detail = await createTask(w.boardPorts, {
				tracker: input.projectId,
				title: input.title,
				description: input.description,
				priority: input.priority,
				labels: input.labels,
				status: "backlog",
			});

			return { id: detail.task.id, key: detail.task.key };
		},
		now: () => w.world.now,
		warn: (message) => w.warns.push(message),
		changed: () => {},
	};
	// A plugin restart is a new service over the same store and KV.
	const boot = () => {
		const service = syncService(deps);

		w.boardPorts.sync = service;
		w.v.engine.mirror = async () => service.tick();

		return service;
	};
	let service = boot();
	const triage = triageHarness(w, {
		linear: (part, save) => service.triage(part, save),
	});

	return {
		w,
		linear,
		key,
		service: () => service,
		restart: () => {
			service = boot();
		},
		pending: async () =>
			(await w.board.inbox()).items.map((item) => item.identifier),
		row: async (taskKey: string) =>
			(await w.board.board({ trackerId: ALL_TRACKER_ID })).find(
				(row) => row.key === taskKey,
			),
		openRequests: () =>
			linear.requests.filter((request) =>
				request.query.includes("GafferOpenIssues"),
			).length,
		// The triage click, then every half to its end.
		triage: async () => {
			await w.board.triageStart();

			for (let turn = 0; turn < 500; turn += 1) {
				const run = await w.board.triageRun();

				if (!triageRunning(run)) {
					await w.settle();

					return run;
				}

				await new Promise((resolve) => setTimeout(resolve, 0));
			}

			throw new Error("the triage did not finish");
		},
		harness: triage,
	};
};
