import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
	ColumnRole,
	columnRoleOf,
	parseFlowSpec,
	rolesOf,
} from "../spec/index.js";
import { HERMES_FLOW, moveTo } from "./flow.js";
import { HermesStage } from "./stages.js";

const file = (): unknown =>
	JSON.parse(
		readFileSync(
			new URL("../../flows-proposed/hermes.v1.flow.json", import.meta.url),
			"utf8",
		),
	);

describe("the hermes flow", () => {
	it("is the file in flows-proposed, a valid spec", () => {
		expect(parseFlowSpec(file())).toEqual({ spec: HERMES_FLOW });
		expect(parseFlowSpec(HERMES_FLOW)).toEqual({ spec: HERMES_FLOW });
	});

	it("lets every stage reach every other through its goto action", () => {
		for (const stage of Object.values(HermesStage)) {
			const others = Object.values(HermesStage).filter(
				(other) => other !== stage,
			);

			expect(HERMES_FLOW.stages[stage]?.actions).toEqual(others.map(moveTo));
			expect(HERMES_FLOW.effects[moveTo(stage)]).toMatchObject({
				block: "goto",
				params: { stage },
			});
		}
	});

	it("puts the owner's stages under Needs you and Hermes' under Working", () => {
		const role = (stage: HermesStage) => columnRoleOf(HERMES_FLOW, stage);

		expect(role(HermesStage.Owner)).toBe(ColumnRole.Attention);
		expect(role(HermesStage.Check)).toBe(ColumnRole.Attention);
		expect(role(HermesStage.Hermes)).toBe(ColumnRole.Machine);
		expect(role(HermesStage.Later)).toBe(ColumnRole.Backlog);
		expect(role(HermesStage.Done)).toBe(ColumnRole.TerminalDone);
		expect(role(HermesStage.Dismissed)).toBe(ColumnRole.TerminalCanceled);
		expect(rolesOf(HERMES_FLOW, HermesStage.Hermes)).toEqual({
			builder: false,
			attention: false,
		});
	});

	it("has no git, checks, review or merge and no draggable card", () => {
		const blocks = new Set(
			Object.values(HERMES_FLOW.effects).map((effect) => effect.block),
		);

		expect([...blocks]).toEqual(["goto"]);
		expect(
			HERMES_FLOW.columns.every(
				(column) => column.drag === "locked" && column.drop === false,
			),
		).toBe(true);
		expect(Object.values(HERMES_FLOW.stages).some((s) => s.onEnter)).toBe(
			false,
		);
	});
});
