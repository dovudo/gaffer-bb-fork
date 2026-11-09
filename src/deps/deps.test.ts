import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KANBAN_SPEC, parseFlowSpec } from "../spec/index.js";
import { openStore } from "../store/test-db.js";
import { Stage } from "../store/types.js";
import { launches, startActionOf } from "./launches.js";
import { launchRefusal } from "./refusal.js";
import { waitingOn } from "./waiting.js";

const planner = () => {
	const parsed = parseFlowSpec(
		JSON.parse(
			readFileSync(
				new URL("../../flows-proposed/planner.flow.json", import.meta.url),
				"utf8",
			),
		),
	);

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

describe("launches", () => {
	it("is true for the actions that begin work, whatever they are called", () => {
		const spec = planner();

		expect(launches(spec, "start")).toBe(true);
		expect(launches(spec, "retry")).toBe(true);
		expect(launches(KANBAN_SPEC, "start")).toBe(true);
	});

	it("is false for queueing, moves back and planning", () => {
		const spec = planner();

		for (const effect of [
			"plan",
			"backlog",
			"cancel",
			"decompose",
			"approvePlan",
			"epicDone",
			"nope",
		]) {
			expect(launches(spec, effect)).toBe(false);
		}
	});

	it("picks start as the starting action of a stage", () => {
		expect(startActionOf(planner(), "backlog")).toBe("start");
		expect(startActionOf(planner(), "review")).toBeUndefined();
	});
});

describe("launchRefusal", () => {
	const setup = () => {
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Demo" });
		const make = (title: string) =>
			store.createTask({ projectId: project.id, title });

		return { store, make };
	};

	it("names the open blockers and lets go once they are done", () => {
		const { store, make } = setup();
		const [a, b, c] = [make("a"), make("b"), make("c")];

		if (!a || !b || !c) {
			throw new Error("tasks");
		}

		store.addEdge(a.id, c.id);
		store.addEdge(b.id, c.id);
		const ask = () =>
			launchRefusal(store, planner(), {
				taskId: c.id,
				stageId: "backlog",
				effect: "start",
			});

		expect(ask()).toBe(
			`Gaffer: start waits for dependencies: ${a.key}, ${b.key} (not done yet)`,
		);
		store.setStage(a.id, Stage.Done);
		expect(ask()).toContain(b.key);
		expect(ask()).not.toContain(a.key);
		store.setStage(b.id, Stage.Done);
		expect(ask()).toBeUndefined();
	});

	it("says a canceled dependency is final", () => {
		const { store, make } = setup();
		const [a, b] = [make("a"), make("b")];

		if (!a || !b) {
			throw new Error("tasks");
		}

		store.addEdge(a.id, b.id);
		store.setStage(a.id, Stage.Canceled);

		expect(waitingOn(store, b.id).canceled).toEqual([a.key]);
		expect(
			launchRefusal(store, planner(), {
				taskId: b.id,
				stageId: "backlog",
				effect: "start",
			}),
		).toContain(`${a.key} was canceled`);
	});

	it("leaves non-launching actions and unlisted actions alone", () => {
		const { store, make } = setup();
		const [a, b] = [make("a"), make("b")];

		if (!a || !b) {
			throw new Error("tasks");
		}

		store.addEdge(a.id, b.id);
		const ask = (effect: string, stageId = "backlog") =>
			launchRefusal(store, planner(), { taskId: b.id, stageId, effect });

		expect(ask("cancel")).toBeUndefined();
		expect(ask("plan")).toBeUndefined();
		expect(ask("start", "review")).toBeUndefined();
	});

	it("never starts a goal", () => {
		const { store, make } = setup();
		const epic = make("goal");

		store.savePlanData(epic.id, "{}");

		expect(
			launchRefusal(store, planner(), {
				taskId: epic.id,
				stageId: "needs_human",
				effect: "retry",
			}),
		).toContain("not for a goal");
	});
});
