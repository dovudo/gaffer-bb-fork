import { describe, expect, it } from "vitest";
import { editTask, removeTask } from "./edit.js";
import { type Plan, PlanFlow } from "./types.js";

const task = (ref: string, dependsOn: string[] = []) => ({
	ref,
	title: ref,
	description: `do ${ref}`,
	acceptance: ["ok"],
	dependsOn,
	flow: PlanFlow.Code,
});
const plan: Plan = {
	summary: "s",
	tasks: [task("a"), task("b", ["a"]), task("c", ["a"]), task("d", ["b", "c"])],
};

describe("removeTask", () => {
	it("removes a leaf", () => {
		const removed = removeTask(plan, "d", false);

		expect(removed.ok && removed.plan.tasks.map((item) => item.ref)).toEqual([
			"a",
			"b",
			"c",
		]);
	});

	it("refuses a task others depend on and names them", () => {
		const removed = removeTask(plan, "b", false);

		expect(removed).toMatchObject({ ok: false, dependents: ["d"] });
		expect(!removed.ok && removed.error).toContain('"b" is a dependency of d');
	});

	it("rewires the dependents to the removed task's own dependencies", () => {
		const removed = removeTask(plan, "b", true);

		expect(
			removed.ok &&
				removed.plan.tasks.find((item) => item.ref === "d")?.dependsOn,
		).toEqual(["a", "c"]);
	});

	it("does not leave duplicate dependencies after rewiring", () => {
		const removed = removeTask(plan, "a", true);

		expect(
			removed.ok && removed.plan.tasks.map((item) => item.dependsOn),
		).toEqual([[], [], ["b", "c"]]);
	});

	it("refuses an unknown ref and the last task", () => {
		expect(removeTask(plan, "zz", true).ok).toBe(false);
		expect(removeTask({ summary: "s", tasks: [task("a")] }, "a", true).ok).toBe(
			false,
		);
	});
});

describe("editTask", () => {
	it("changes the title and description only", () => {
		const edited = editTask(plan, "a", { title: " New ", description: "text" });

		expect(edited.tasks[0]).toMatchObject({
			title: "New",
			description: "text",
			dependsOn: [],
		});
		expect(edited.tasks[1]).toBe(plan.tasks[1]);
	});

	it("keeps a field that is left out or blank, and refuses an unknown ref", () => {
		expect(editTask(plan, "a", { title: "  " }).tasks[0]?.title).toBe("a");
		expect(() => editTask(plan, "zz", { title: "x" })).toThrow('no task "zz"');
	});
});
