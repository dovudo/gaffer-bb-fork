import { afterEach, describe, expect, it } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { SECURITY_SPEC } from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { ApplyMode } from "../versions/index.js";
import { applyFlowVersion } from "./apply.js";
import { STALE_FLOW } from "./apply-checks.js";
import { CHANGED_CHANNEL } from "./call.js";
import type { Engine } from "./types.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

describe("applyFlowVersion with an expected latest version (ADR 0029)", () => {
	it("stores and publishes once for two concurrent applies of the same base", async () => {
		current = createVersionedEngine();
		const versioned = current;
		const published: string[] = [];
		const engine: Engine = {
			...versioned.engine,
			publish: (channel) => {
				published.push(channel);
			},
		};
		const apply = () =>
			applyFlowVersion(
				engine,
				versioned.project.id,
				KANBAN_SPEC,
				ApplyMode.Drain,
				{ latest: null },
			);
		const results = await Promise.all([apply(), apply()]);

		expect(results.map((result) => result.ok).sort()).toEqual([false, true]);
		expect(results).toContainEqual({ ok: false, issues: [STALE_FLOW] });
		expect(versioned.store.listFlowVersions(versioned.project.id)).toHaveLength(
			1,
		);
		expect(published).toEqual([CHANGED_CHANNEL]);
	});

	it("stores the next version when the expected one is the latest", async () => {
		current = createVersionedEngine();
		const { engine, project } = current;
		await applyFlowVersion(engine, project.id, KANBAN_SPEC, ApplyMode.Drain);
		const next = await applyFlowVersion(
			engine,
			project.id,
			SECURITY_SPEC,
			ApplyMode.Drain,
			{ latest: 1 },
		);

		expect(next).toMatchObject({ ok: true, version: 2 });
	});
});
