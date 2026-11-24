import { describe, expect, it } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { rawData } from "../../test/fakes/raw-data.js";
import { V1_SPEC } from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { openStore } from "../store/test-db.js";
import { dispatchers } from "./dispatch.js";
import { pinnedSpecs } from "./pinned.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const v1 = store.addFlowVersion(project.id, JSON.stringify(V1_SPEC));
	const ports = fakePorts();
	const effects = dispatchers(ports, pinnedSpecs(store), [
		KANBAN_SPEC,
		V1_SPEC,
	]);
	const contextOf = (flowVersionId: number | null, stageName = "backlog") => {
		const context = fakeContext({ taskId: "t1", flowVersionId });
		context.task.stageName = stageName;

		return context;
	};

	return { store, v1, ports, effects, contextOf };
};

describe("dispatchers", () => {
	it("registers every name, with each option from the first spec that sets it", () => {
		const { effects } = setup();

		expect(Object.keys(effects)).toEqual([
			...Object.keys(KANBAN_SPEC.effects),
			"triage",
			"welcome",
			"enter",
			"displace",
			"repin",
			"overBudget",
			"budgetResume",
			"block",
			"machineResume",
		]);
		expect(effects.merge).toMatchObject({ limit: 1, group: "main" });
		expect(effects.revert).toMatchObject({ limit: 1, group: "main" });
		expect(effects.plan?.limit).toBeUndefined();
	});

	it("runs the built-in effect for a null pin, as effectsOf builds it", async () => {
		const { effects, contextOf } = setup();

		expect(await effects.plan?.run(contextOf(null))).toEqual({ goto: "todo" });
	});

	it("runs the pinned version's effect, or parks a pin without it", async () => {
		const { effects, contextOf, v1 } = setup();
		const missing = await effects.triage?.run(contextOf(null));

		expect(await effects.triage?.run(contextOf(v1.id))).toEqual({
			goto: "todo",
		});
		expect(missing?.goto).toBe("needs_human");
		expect(missing?.data?.({ taskId: "t1" })).toEqual({
			taskId: "t1",
			reason: "effect triage is not in flow version built-in",
		});
	});

	it("reads the pin from the snapshot, not the store mirror", async () => {
		const { effects, contextOf, v1, store } = setup();
		const task = store.createTask({
			projectId: v1.projectId,
			title: "mirror",
		});
		store.setTaskFlowVersion(task.id, null);
		const context = contextOf(v1.id);
		context.task.data.taskId = task.id;

		expect(await effects.triage?.run(context)).toEqual({ goto: "todo" });
	});

	it("keeps flowVersionId in a returned data transform", async () => {
		const { effects, contextOf, v1 } = setup();
		const result = await effects.rework?.run(contextOf(v1.id, "review"));

		expect(
			result?.data?.({ taskId: "t1", flowVersionId: v1.id, reason: "x" }),
		).toMatchObject({ flowVersionId: v1.id });
	});

	it("fails the run with the reason of an unreadable or malformed pin", async () => {
		const { effects, contextOf, store, v1 } = setup();
		const bad = store.addFlowVersion(v1.projectId, "{");
		const malformed = contextOf(null);
		malformed.task.data = rawData({ taskId: "t1", flowVersionId: "2" });

		await expect(effects.plan?.run(contextOf(bad.id))).rejects.toThrow(
			`flow version 2 of project ${v1.projectId} is invalid`,
		);
		await expect(effects.plan?.run(malformed)).rejects.toThrow(
			'task t1 has a malformed flow version pin: "2"',
		);
	});
});
