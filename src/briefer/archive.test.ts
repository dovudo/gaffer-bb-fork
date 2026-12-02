import { describe, expect, it } from "vitest";
import { openStore } from "../store/test-db.js";
import { fakeThreads } from "../threads/index.js";
import { ARCHIVE_RETRY_MS, MAX_ARCHIVE_TRIES } from "./archive.js";
import { TPOPS8_FACTS } from "./fixtures-tpops8.js";
import { createBriefer } from "./runner.js";
import type { Seen } from "./trigger.js";

const flush = async () => {
	for (let turn = 0; turn < 10; turn += 1) {
		await new Promise((resolve) => setImmediate(resolve));
	}
};

// One task under Needs you whose briefer runs as thread-1.
const setup = async () => {
	const store = openStore();
	const fake = fakeThreads();
	const project = store.createProject({ prefix: "OC", name: "Sample inbox" });
	const task = store.createTask({ projectId: project.id, title: "panel" });
	const clock = { now: 1_000_000 };
	const briefer = createBriefer({
		store,
		threads: fake.threads,
		gather: async () => ({
			facts: { ...TPOPS8_FACTS, key: "OC-7" },
			place: {
				bbProjectId: "bb-1",
				directory: "/wt/OC-7",
				machineId: null,
				hidden: true,
			},
		}),
		now: () => clock.now,
		warn: () => {},
	});
	const seen = (counter = 5): Seen => ({
		taskId: task.id,
		counter,
		attention: true,
		quiet: false,
		busy: false,
		stage: "check",
		reason: `stop ${counter}`,
	});
	const pass = async (counter = 5) => {
		briefer.task(seen(counter));
		await briefer.pass();
		await flush();
	};

	await pass();

	return { store, fake, task, clock, pass };
};

describe("the briefer's finished threads", () => {
	it("archives the thread of a ready brief once, without stopping it", async () => {
		const world = await setup();

		world.store.finishBrief("thread-1", "{}", null);
		await world.pass();
		world.clock.now += ARCHIVE_RETRY_MS;
		await world.pass();

		expect(world.fake.archived).toEqual(["thread-1"]);
		expect(world.fake.stopped).toEqual([]);
	});

	it("stops, then archives the thread of a brief given up", async () => {
		const world = await setup();

		world.clock.now += 5 * 60_000 + 1;
		await world.pass();

		expect(world.fake.stopped).toEqual(["thread-1"]);
		expect(world.fake.archived).toEqual(["thread-1"]);
	});

	it("archives the briefer of an earlier stop when a new stop comes", async () => {
		const world = await setup();

		await world.pass(6);

		expect(world.fake.archived).toContain("thread-1");
	});

	it("tries a failed archive again a few times, not on every pass", async () => {
		const world = await setup();
		let tries = 0;

		world.fake.threads.archive = async () => {
			tries += 1;
			throw new Error("HTTP 502");
		};
		world.store.finishBrief("thread-1", "{}", null);

		for (let round = 0; round < MAX_ARCHIVE_TRIES + 2; round += 1) {
			await world.pass();
			await world.pass();
			world.clock.now += ARCHIVE_RETRY_MS;
		}

		expect(tries).toBe(MAX_ARCHIVE_TRIES);
	});
});
