import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";

const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const proposed: FlowSpec = JSON.parse(
	readFileSync(
		new URL("../../flows-proposed/claude-sol.v4.flow.json", import.meta.url),
		"utf8",
	),
);
const fileOf = (spec: unknown) => ({ "/work/flow.json": JSON.stringify(spec) });

describe("flows-proposed/claude-sol.v4.flow.json", () => {
	it("is accepted by flow validate", async () => {
		const cli = fresh(fileOf(proposed));
		const json = await cli.json(validate, ctx);

		expect(json.body).toMatchObject({ valid: true });
		expect(JSON.stringify(json.body)).toContain("stages.pr_open");
		expect(cli.store.listFlowVersions(cli.project.id)).toEqual([]);
	});

	it("routes approval through the gate, the PR stages and back", () => {
		const { stages, effects } = proposed;

		expect(effects.aiReview?.params.pass).toBe("approval");
		expect(stages.approval?.onEnter).toBe("gate");
		expect(effects.gate).toMatchObject({
			block: BlockKind.ApprovalGate,
			params: { manual: "review", auto: "pr_opening" },
		});
		expect(effects.merge?.params.pr).toBe("pr_opening");
		expect(stages.pr_opening?.onEnter).toBe("openPr");
		expect(effects.openPr?.params.open).toBe("pr_open");
		expect(stages.pr_open?.actions).toEqual([
			"checkPr",
			"reworkPr",
			"markMerged",
			"cancel",
		]);
		expect(effects.checkPr?.params.done).toBe("done");
		expect(stages.needs_human?.actions).toContain("prRetry");
	});

	it("puts pr_open between review and needs_human on the board", () => {
		const order = proposed.columns.map((column) => column.stage);

		expect(order.indexOf("pr_open")).toBe(order.indexOf("review") + 1);
		expect(order.indexOf("needs_human")).toBe(order.indexOf("pr_open") + 1);
		expect(
			proposed.columns.find((column) => column.stage === "pr_open")?.title,
		).toBe("PR ждёт проверки");
	});

	it("refuses a PR route to a stage that does not exist", async () => {
		const broken = structuredClone(proposed);
		const openPr = broken.effects.openPr;

		if (openPr) {
			openPr.params = { open: "pr_ghost" };
		}

		const json = await fresh(fileOf(broken)).json(validate, ctx);

		expect(json.body).toMatchObject({ error: { code: "invalid_spec" } });
		expect(JSON.stringify(json.body)).toContain('unknown stage \\"pr_ghost\\"');
	});

	it("refuses a PR stage with no column", async () => {
		const broken = structuredClone(proposed);
		broken.columns = broken.columns.filter(
			(column) => column.stage !== "pr_open",
		);

		const json = await fresh(fileOf(broken)).json(validate, ctx);

		expect(JSON.stringify(json.body)).toContain(
			'stage \\"pr_open\\" has no column',
		);
	});
});
