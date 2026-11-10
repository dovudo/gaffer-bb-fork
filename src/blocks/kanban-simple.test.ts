import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { noopPorts, type Ports } from "../effects/index.js";
import { EffectName } from "../flow/index.js";
import { effectsOf, KANBAN } from "./index.js";

const lookup = (ports: Ports) => effectsOf(ports, KANBAN);

const record = (name: EffectName) =>
	characterize(lookup(noopPorts)[name], RICH_BASE);

describe("moves, recorded before the blocks refactor", () => {
	it("plan", async () => {
		expect(await record(EffectName.Plan)).toStrictEqual({
			data: undefined,
			goto: "todo",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("start", async () => {
		expect(await record(EffectName.Start)).toStrictEqual({
			data: undefined,
			goto: "claiming",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("reopen", async () => {
		expect(await record(EffectName.Reopen)).toStrictEqual({
			data: undefined,
			goto: "todo",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("built", async () => {
		expect(await record(EffectName.Built)).toStrictEqual({
			data: undefined,
			goto: "verifying",
			group: undefined,
			limit: undefined,
			steps: [],
		});
	});

	it("stop", async () => {
		expect(await record(EffectName.Stop)).toStrictEqual({
			// The person's stop is remembered as `held` (ADR 0059).
			data: { ...RICH_BASE, held: true },
			goto: "todo",
			group: undefined,
			limit: undefined,
			steps: ["stop threads", "remove ai review copy", "remove planner copy"],
		});
	});

	it("backlog", async () => {
		expect(await record(EffectName.Backlog)).toStrictEqual({
			// The person's stop is remembered as `held` (ADR 0059).
			data: { ...RICH_BASE, held: true },
			goto: "backlog",
			group: undefined,
			limit: undefined,
			steps: ["stop threads", "remove ai review copy", "remove planner copy"],
		});
	});

	it("cancel", async () => {
		expect(await record(EffectName.Cancel)).toStrictEqual({
			// The person's stop is remembered as `held` (ADR 0059).
			data: { ...RICH_BASE, held: true },
			goto: "canceled",
			group: undefined,
			limit: undefined,
			steps: ["stop threads", "remove ai review copy", "remove planner copy"],
		});
	});
});
