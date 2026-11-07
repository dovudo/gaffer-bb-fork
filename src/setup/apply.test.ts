import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { STALE_FLOW } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { setupApply } from "./apply.js";
import { flowPreview } from "./preview.js";
import { setupState } from "./state.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const setup = () => {
	current = createVersionedEngine();
	const board = versionedBoard(current);
	const trackerId = current.project.id;
	const apply = () =>
		setupApply(board.ports, {
			trackerId,
			spec: KANBAN_SPEC,
			baseVersion: null,
		});

	return { ...board, versioned: current, trackerId, apply };
};

describe("setupApply", () => {
	it("stores the first version, settles once and never calls changed", async () => {
		const test = setup();

		expect(setupState(test.ports, test.trackerId).needsFlow).toBe(true);
		expect(await test.apply()).toMatchObject({ ok: true, version: 1 });
		expect(setupState(test.ports, test.trackerId).needsFlow).toBe(false);
		expect(test.settles.count).toBe(1);
		expect(test.changes.count).toBe(0);
		expect(
			await flowPreview(test.ports, test.trackerId, KANBAN_SPEC),
		).toMatchObject({
			ok: true,
			same: true,
			base: "version 1",
			baseVersion: 1,
			changes: [],
		});
	});

	it("refuses a stale base and stores one version for two concurrent applies", async () => {
		const test = setup();
		const both = await Promise.all([test.apply(), test.apply()]);
		const stale = await test.apply();

		expect(both.filter((result) => result.ok)).toHaveLength(1);
		expect(stale).toEqual({ ok: false, issues: [STALE_FLOW] });
		expect(test.versioned.store.listFlowVersions(test.trackerId)).toHaveLength(
			1,
		);
		expect(test.settles.count).toBe(1);
	});
});
