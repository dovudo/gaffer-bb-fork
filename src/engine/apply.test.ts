import { afterEach, describe, expect, it, vi } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import {
	NO_TODO_SPEC,
	SECURITY_SPEC,
} from "../../test/fixtures/version-specs.js";
import { BlockKind } from "../blocks/index.js";
import { ApplyMode } from "../versions/index.js";
import { applyFlowVersion } from "./apply.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const versioned = () => {
	current = createVersionedEngine();

	return current;
};

describe("applyFlowVersion", () => {
	it("stores nothing for an invalid spec, a refused spec or an unknown project", async () => {
		const test = versioned();
		const reserved = structuredClone(NO_TODO_SPEC);
		reserved.effects.enter = {
			block: BlockKind.Goto,
			params: { stage: "backlog" },
			label: "E",
		};
		reserved.stages.backlog?.actions.push("enter");

		const results = [
			await applyFlowVersion(
				test.engine,
				test.project.id,
				{ name: "x" },
				ApplyMode.Drain,
			),
			await applyFlowVersion(
				test.engine,
				test.project.id,
				reserved,
				ApplyMode.Drain,
			),
			await applyFlowVersion(
				test.engine,
				"missing",
				NO_TODO_SPEC,
				ApplyMode.Drain,
			),
		];

		expect(results.map((result) => result.ok)).toEqual([false, false, false]);
		expect(results[1]).toEqual({
			ok: false,
			issues: ["effects.enter: the name is reserved for the engine"],
		});
		expect(results[2]).toEqual({
			ok: false,
			issues: ["Project not found: missing"],
		});
		expect(test.store.allFlowVersions()).toEqual([]);
	});

	it("drains: stores the parsed spec, registers it, touches no task and publishes once", async () => {
		const test = versioned();
		const { task } = await idleTaskIn(test, "backlog");
		const call = vi.spyOn(test.fake.core, "call");
		const update = vi.spyOn(test.fake.core, "update");
		const publish = vi.spyOn(test.engine, "publish");

		const result = await applyFlowVersion(
			test.engine,
			test.project.id,
			JSON.parse(JSON.stringify(SECURITY_SPEC)),
			ApplyMode.Drain,
		);

		expect(result).toEqual({
			ok: true,
			version: 1,
			warnings: [expect.stringContaining("stages.security")],
			migrated: [],
			displaced: [],
			draining: [],
			unfinished: [],
		});
		expect(test.store.latestFlowVersion(test.project.id)?.spec).toBe(
			JSON.stringify(SECURITY_SPEC),
		);
		expect(test.engine.flow.stages.security).toBeDefined();
		expect(Object.hasOwn(test.engine.flow.effects, "secure")).toBe(true);
		expect(test.store.taskFlowVersion(task.id)).toBeNull();
		expect(call).not.toHaveBeenCalled();
		expect(update).not.toHaveBeenCalled();
		expect(publish).toHaveBeenCalledTimes(1);
	});

	it("numbers overlapping applies in order, each published once", async () => {
		const test = versioned();
		const publish = vi.spyOn(test.engine, "publish");

		const results = await Promise.all([
			applyFlowVersion(
				test.engine,
				test.project.id,
				NO_TODO_SPEC,
				ApplyMode.Drain,
			),
			applyFlowVersion(
				test.engine,
				test.project.id,
				SECURITY_SPEC,
				ApplyMode.Migrate,
			),
		]);

		expect(results.map((result) => result.ok && result.version)).toEqual([
			1, 2,
		]);
		expect(publish).toHaveBeenCalledTimes(2);
	});
});
