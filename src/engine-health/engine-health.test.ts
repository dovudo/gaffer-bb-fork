import { describe, expect, it } from "vitest";
import { CoreStatus } from "../core/index.js";
import { MAX_OUTAGE_RETRIES, outageState } from "../engine/outage.js";
import type { HostCall } from "../remote/index.js";
import { openStore } from "../store/test-db.js";
import { countedHostCall } from "./counted.js";
import { createLinkLog, LINK_WINDOW_MS } from "./links.js";
import { type ParkedEngine, parkedOnLink } from "./parked.js";
import { CoreState } from "./types.js";
import { engineHealth } from "./view.js";

const LOST =
	"verify did not run: git fetch: machine host-1: Host is not connected";

const clock = () => {
	let now = 1_000_000;

	return { now: () => now, later: (ms: number) => (now += ms) };
};

describe("the link log", () => {
	it("counts lost calls per machine over the last hour, newest errors first", () => {
		const time = clock();
		const log = createLinkLog(time.now);

		for (let index = 0; index < 7; index++) {
			log.record("host-1", `Host is not connected ${index}\nstack`);
		}

		log.record("host-2", "socket hang up");

		const [one] = log.stats();

		expect(one?.drops).toBe(7);
		expect(one?.errors).toHaveLength(5);
		expect(one?.errors[0]?.text).toBe("Host is not connected 6");

		time.later(LINK_WINDOW_MS);
		expect(log.stats()).toEqual([]);
	});

	it("is fed by the host calls: a lost connection counts, an abort or a refusal does not", async () => {
		const log = createLinkLog(() => 0);
		const failing = (message: string): HostCall => ({
			run: async () => {
				throw new Error(message);
			},
			exists: async () => {
				throw new Error(message);
			},
		});
		const options = { hostId: "host-1", timeoutMs: 1000 };
		const input = {
			program: { file: "git", args: [] },
			cwd: "/r",
			env: {},
			timeoutMs: 1,
			maxBytes: 1,
		};

		await expect(
			countedHostCall(failing("Host is not connected"), log).run(
				input,
				options,
			),
		).rejects.toThrow();
		await expect(
			countedHostCall(failing("ECONNRESET"), log).exists("/r", "host-1"),
		).rejects.toThrow();
		await expect(
			countedHostCall(failing("permission denied"), log).run(input, options),
		).rejects.toThrow();

		const aborted = new AbortController();

		aborted.abort();
		await expect(
			countedHostCall(failing("socket hang up"), log).run(input, {
				...options,
				signal: aborted.signal,
			}),
		).rejects.toThrow();

		expect(log.stats()[0]?.drops).toBe(2);
	});
});

const world = () => {
	const store = openStore();
	const project = store.createProject({
		prefix: "TP",
		name: "Demo",
		bbProjectId: "bb-1",
	});
	// Two wait for the link; a failed check and a model outage do not.
	const tasks = [0, 1, 2, 3].map((index) =>
		store.createTask({ projectId: project.id, title: `T${index}` }),
	);
	const reasons = [
		LOST,
		LOST,
		"verify failed after 3 attempts: npm test",
		"AI review did not run: no reviewer is available: codex/gpt-6.1-sol: provider not available",
	];
	const cores = tasks.map((task, index) => {
		store.linkCoreTask(task.id, `core-${index}`);

		return {
			id: `core-${index}`,
			stageName: "needs_human",
			effectName: null,
			counter: 1,
			enteredAt: 1,
			data: {
				taskId: task.id,
				reason: reasons[index] ?? null,
			},
		};
	});
	const outages = outageState();
	const engine: ParkedEngine = {
		core: { listTasks: async () => cores },
		store,
		outages,
	};

	return { store, project, tasks, cores, engine, outages };
};

describe("tasks waiting for their machine's link", () => {
	it("counts the tasks parked on a lost connection while Gaffer still retries them", async () => {
		const { engine, outages, tasks } = world();
		const first = tasks[0]?.id ?? "";
		const second = tasks[1]?.id ?? "";

		outages.seen.set(first, { counter: 1, at: 5_000 });
		outages.seen.set(second, { counter: 1, at: 9_000 });

		expect(await parkedOnLink(engine, () => "host-1")).toEqual([
			{ machine: "host-1", since: 5_000 },
			{ machine: "host-1", since: 9_000 },
		]);

		// Its retries used up: it waits for a person, not for the link.
		outages.retries.set(second, MAX_OUTAGE_RETRIES);
		expect(await parkedOnLink(engine, () => "host-1")).toHaveLength(1);
		// A project on the plugin's own machine has no link to lose.
		expect(await parkedOnLink(engine, () => null)).toEqual([]);
	});

	it("shows the core's retry and each machine in trouble, by name", async () => {
		const { engine, outages, tasks, store, project } = world();
		const links = createLinkLog(() => 0);

		outages.seen.set(tasks[0]?.id ?? "", { counter: 1, at: 5_000 });
		links.record("host-1", "Host is not connected");

		const view = await engineHealth({
			runtime: () => ({
				status: CoreStatus.Failed,
				message: "failed: timeout",
				retry: { attempt: 3, at: 70_000 },
			}),
			engine: () => engine,
			projects: () => store.listProjects(),
			machineOf: () => "host-1",
			links,
			hostNames: async () => new Map([["host-1", "build-server"]]),
			warn: () => {},
		});

		expect(view.core).toEqual({
			state: CoreState.Failed,
			message: "failed: timeout",
			attempt: 3,
			nextAt: 70_000,
		});
		expect(view.machines).toEqual([
			{
				machine: "host-1",
				machineName: "build-server",
				projects: [project.prefix],
				waiting: 2,
				since: 5_000,
				drops: 1,
				errors: [{ at: 0, text: "Host is not connected" }],
			},
		]);
	});
});
