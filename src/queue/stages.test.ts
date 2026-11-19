import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KANBAN_SPEC, parseFlowSpec } from "../spec/index.js";
import { queueActionOf, queueStageOf, runningStage } from "./stages.js";

const FLOWS = new URL("../../flows-proposed/", import.meta.url);

const specOf = (name: string) => {
	const parsed = parseFlowSpec(
		JSON.parse(readFileSync(new URL(name, FLOWS), "utf8")),
	);

	if (!("spec" in parsed)) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

// The planner and the Hermes mirror (ADR 0071) have no queue: nothing starts by itself there.
const flows = readdirSync(FLOWS).filter(
	(name) =>
		name.endsWith(".flow.json") &&
		!name.startsWith("planner") &&
		!name.startsWith("hermes"),
);

describe("the action into the queue", () => {
	it("is `plan` from the backlog of the code and the ops flow, none from the queue itself", () => {
		for (const name of ["claude-sol.v8.flow.json", "ops.v4.flow.json"]) {
			expect(queueActionOf(specOf(name), "backlog")).toBe("plan");
			expect(queueActionOf(specOf(name), "todo")).toBeUndefined();
		}
	});
});

describe("the queue stage, read from the spec", () => {
	it("is `todo` for the built-in kanban spec", () => {
		expect(queueStageOf(KANBAN_SPEC)).toBe("todo");
	});

	it.each(flows)("is `todo` for flows-proposed/%s", (name) => {
		expect(queueStageOf(specOf(name))).toBe("todo");
	});

	it("follows the spec and not the names: a renamed pair of stages", () => {
		const spec = specOf("ops.v4.flow.json");
		const renamed = JSON.parse(
			JSON.stringify(spec)
				.replaceAll('"todo"', '"ready"')
				.replaceAll('"backlog"', '"ideas"'),
		);

		expect(queueStageOf(renamed)).toBe("ready");
	});

	it("is none when two stages could be the queue", () => {
		const spec = specOf("ops.v4.flow.json");
		const two = {
			...spec,
			stages: { ...spec.stages, backlog: { actions: ["start"] } },
		};

		expect(queueStageOf(two)).toBeUndefined();
	});
});

describe("running stages, read from the spec", () => {
	it("counts the stages where the machine works, not the ones that wait for a person or a time", () => {
		const spec = specOf("claude-sol.v8.flow.json");
		const running = Object.keys(spec.stages).filter((id) =>
			runningStage(spec, id),
		);

		expect(running.sort()).toEqual(
			[
				"ai_review",
				"approval",
				"building",
				"claiming",
				"evaluating",
				"merging",
				"planning",
				"pr_opening",
				"verifying",
			].sort(),
		);
	});

	it("counts nothing in the ops flow's waiting, check, done, needs_human or queue stages", () => {
		const spec = specOf("ops.v4.flow.json");

		for (const id of [
			"todo",
			"backlog",
			"waiting",
			"check",
			"done",
			"needs_human",
			"canceled",
		]) {
			expect(runningStage(spec, id)).toBe(false);
		}

		for (const id of ["preparing", "working", "evaluating"]) {
			expect(runningStage(spec, id)).toBe(true);
		}
	});

	it("counts the built-in stages with an effect and not review", () => {
		for (const id of ["claiming", "building", "verifying", "merging"]) {
			expect(runningStage(KANBAN_SPEC, id)).toBe(true);
		}

		for (const id of ["todo", "review", "done", "needs_human"]) {
			expect(runningStage(KANBAN_SPEC, id)).toBe(false);
		}
	});
});
