import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { V1_SPEC } from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { openStore } from "../store/test-db.js";
import { dispatchers } from "./dispatch.js";
import { pinnedSpecs } from "./pinned.js";
import { keepPin } from "./results.js";
import { shownEffectName } from "./shown.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const v1 = store.addFlowVersion(project.id, JSON.stringify(V1_SPEC));
	const comment = vi.fn();
	const effects = dispatchers(fakePorts({ comment }), pinnedSpecs(store), [
		KANBAN_SPEC,
		V1_SPEC,
	]);
	const contextOf = (flowVersionId: number | null, stageName: string) => {
		const context = fakeContext({ taskId: "t1", flowVersionId });
		context.task.stageName = stageName;

		return context;
	};

	return { v1, comment, effects, contextOf };
};

describe("internal effects", () => {
	it("enter runs the pinned onEnter of the stage, or returns {}", async () => {
		const { v1, comment, effects, contextOf } = setup();

		expect(await effects.enter?.run(contextOf(null, "backlog"))).toEqual({});
		expect(comment).not.toHaveBeenCalled();
		expect(await effects.enter?.run(contextOf(v1.id, "backlog"))).toEqual({});
		expect(comment).toHaveBeenCalledWith("t1", "Gaffer: entered backlog");
	});

	it("repin returns {} and displace parks the task with a stable reason", async () => {
		const { v1, effects, contextOf } = setup();
		const displaced = await effects.displace?.run(contextOf(v1.id, "todo"));

		expect(await effects.repin?.run(contextOf(v1.id, "todo"))).toEqual({});
		expect(displaced?.goto).toBe("needs_human");
		expect(displaced?.data?.({ taskId: "t1", flowVersionId: v1.id })).toEqual({
			taskId: "t1",
			flowVersionId: v1.id,
			reason: "stage todo was removed in flow version 1",
		});
	});
});

describe("keepPin", () => {
	it("puts the latest pin back over a transform that drops it", () => {
		const kept = keepPin({ data: () => ({ taskId: "t1" }), goto: "x" });

		expect(kept.goto).toBe("x");
		expect(kept.data?.({ taskId: "t1", flowVersionId: 4 })).toEqual({
			taskId: "t1",
			flowVersionId: 4,
		});
		expect(kept.data?.({ taskId: "t1" })).toEqual({ taskId: "t1" });
		expect(keepPin({})).toEqual({});
	});
});

describe("shownEffectName", () => {
	it("shows enter as the pinned onEnter and hides displace and repin", () => {
		expect(shownEffectName(V1_SPEC, "backlog", "enter")).toBe("welcome");
		expect(shownEffectName(KANBAN_SPEC, "backlog", "enter")).toBeNull();
		expect(shownEffectName(KANBAN_SPEC, "todo", "displace")).toBeNull();
		expect(shownEffectName(KANBAN_SPEC, "todo", "repin")).toBeNull();
		expect(shownEffectName(KANBAN_SPEC, "building", "build")).toBe("build");
		expect(shownEffectName(KANBAN_SPEC, "todo", null)).toBeNull();
	});
});
