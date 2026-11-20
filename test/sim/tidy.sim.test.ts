import { afterEach, describe, expect, it, vi } from "vitest";
import { ThreadsMode } from "../../src/settings/index.js";
import { doneReport, waitWorld } from "./wait-world.js";

// Which threads Gaffer starts hidden in bb (ADR 0072), over the whole engine with a fake core.
vi.setConfig({ testTimeout: 60_000 });

let cleanup: (() => void) | undefined;

afterEach(() => cleanup?.());

const spawnedBy = async (mode: ThreadsMode | null) => {
	const x = await waitWorld();

	cleanup = () => x.w.cleanup();

	if (mode !== null) {
		x.w.store.updateSettings(x.w.project.id, { threads: mode });
	}

	await x.click("start");
	x.verdicts.push(doneReport());
	await x.built();

	return x.w.fake.spawned.map((input) => [
		input.title.replace(/ .*/, ""),
		input.hidden ?? false,
	]);
};

describe("service threads start hidden", () => {
	it("hides the evaluator and leaves the builder visible by default", async () => {
		const spawned = await spawnedBy(null);

		expect(spawned).toContainEqual(["Evaluate", true]);
		expect(spawned.filter(([title]) => title !== "Evaluate")).not.toEqual([]);
		expect(
			spawned
				.filter(([title]) => title !== "Evaluate")
				.map(([, hidden]) => hidden),
		).not.toContain(true);
	});

	it("leaves every thread visible when the project keeps threads", async () => {
		const spawned = await spawnedBy(ThreadsMode.Keep);

		expect(spawned.map(([, hidden]) => hidden)).not.toContain(true);
	});
});
