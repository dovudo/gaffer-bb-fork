import { describe, expect, it } from "vitest";
import {
	LABEL_SPEC,
	NO_TODO_SPEC,
	SECURITY_SPEC,
	V1_SPEC,
} from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC, stagesOf } from "../spec/index.js";
import { minimalSpec } from "../spec/test-spec.js";
import { effectNames, unionStages } from "./union.js";

const INTERNAL = [
	"displace",
	"repin",
	"overBudget",
	"budgetResume",
	"block",
	"enter",
	"machineResume",
];

const kanbanUnion = Object.fromEntries(
	Object.entries(stagesOf(KANBAN_SPEC)).map(([stageId, stage]) => [
		stageId,
		{ ...stage, effects: [...(stage.effects ?? []), ...INTERNAL] },
	]),
);

describe("unionStages", () => {
	it("is KANBAN's stage rules plus the internal effects on every stage", () => {
		expect(unionStages([KANBAN_SPEC])).toStrictEqual(kanbanUnion);
	});

	it("adds a new stage and action in first-appearance order", () => {
		const union = unionStages([KANBAN_SPEC, SECURITY_SPEC]);

		expect(Object.keys(union)).toEqual([
			...Object.keys(kanbanUnion),
			"security",
		]);
		expect(union.security).toEqual({
			effects: ["start", "cancel", ...INTERNAL],
		});
		expect(union.backlog?.effects).toEqual([
			"plan",
			"start",
			"cancel",
			"secure",
			...INTERNAL,
		]);
	});

	it("turns an onEnter the specs disagree on into enter", () => {
		const union = unionStages([KANBAN_SPEC, V1_SPEC]);

		expect(union.backlog).toEqual({
			onEnter: "enter",
			effects: ["plan", "start", "cancel", "triage", ...INTERNAL],
		});
		expect(union.claiming?.onEnter).toBe("claim");
	});

	it("keeps an onEnter only specs with the stage agree on", () => {
		const other = {
			...minimalSpec(),
			stages: { ...minimalSpec().stages, claiming: { actions: ["go"] } },
		};

		expect(unionStages([KANBAN_SPEC, other]).claiming?.onEnter).toBe("enter");
		expect(unionStages([KANBAN_SPEC, minimalSpec()]).claiming?.onEnter).toBe(
			"claim",
		);
		expect(unionStages([minimalSpec(), minimalSpec()]).todo).toEqual({
			effects: ["go", ...INTERNAL],
		});
	});

	it("is the kanban union for specs that only drop or relabel", () => {
		expect(unionStages([KANBAN_SPEC, NO_TODO_SPEC])).toStrictEqual(kanbanUnion);
		expect(unionStages([KANBAN_SPEC, LABEL_SPEC])).toStrictEqual(kanbanUnion);
	});
});

describe("effectNames", () => {
	it("lists every spec's effects once, then the internal effects", () => {
		expect(effectNames([KANBAN_SPEC, V1_SPEC])).toEqual([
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
	});
});
