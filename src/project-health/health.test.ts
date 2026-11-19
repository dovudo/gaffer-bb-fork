import { describe, expect, it } from "vitest";
import { HERMES_DETAIL, projectHealth } from "./health.js";
import { HealthState } from "./state.js";
import type { HealthDeps, HealthProject } from "./types.js";

const project = (bbProjectId: string | null = "proj_a"): HealthProject => ({
	id: "p1",
	prefix: "ABC",
	bbProjectId,
});

// A health service over a scripted bb: `sources` by bb project id, an Error value is what bb throws.
const setup = (
	sources: Record<string, string[] | Error>,
	options: {
		machine?: string | null;
		timeoutMs?: number;
		hermes?: (projectId: string) => boolean;
	} = {},
) => {
	const state = { clock: 0, calls: [] as string[], hang: false };
	const deps: HealthDeps = {
		sourceHosts: (bbProjectId, signal) => {
			state.calls.push(bbProjectId);

			if (state.hang) {
				return new Promise((_, reject) =>
					signal.addEventListener("abort", () => reject(new Error("aborted"))),
				);
			}

			const found = sources[bbProjectId];

			return found instanceof Error || found === undefined
				? Promise.reject(found ?? new Error("HTTP 404: Project not found"))
				: Promise.resolve(found);
		},
		machineOf: () => options.machine ?? null,
		now: () => state.clock,
		timeoutMs: options.timeoutMs ?? 20,
		...(options.hermes ? { hermes: options.hermes } : {}),
	};

	return { state, health: projectHealth(deps) };
};

describe("projectHealth", () => {
	it("is ok when bb reads the project and no machine is set", async () => {
		const { health } = setup({ proj_a: ["host_x"] });

		expect(await health.of(project())).toEqual({
			state: HealthState.Ok,
			detail: null,
		});
	});

	it("is ok when the project's machine has a source", async () => {
		const { health } = setup({ proj_a: ["host_x"] }, { machine: "host_x" });

		expect((await health.of(project())).state).toBe(HealthState.Ok);
	});

	it("is no_source_on_machine, naming the repair, when the machine has none", async () => {
		const { health } = setup({ proj_a: ["host_x"] }, { machine: "host_srv" });
		const result = await health.of(project());

		expect(result.state).toBe(HealthState.NoSourceOnMachine);
		expect(result.detail).toContain("host_srv");
		expect(result.detail).toContain("project link --project ABC");
	});

	it("is bb_missing for a clear 404, naming the fix", async () => {
		const { health } = setup({
			proj_a: new Error("HTTP 404: Project not found"),
		});
		const result = await health.of(project());

		expect(result.state).toBe(HealthState.BbMissing);
		expect(result.detail).toContain("proj_a");
		expect(result.detail).toContain("project link --project ABC");
	});

	it("is bb_missing for a project that is not linked", async () => {
		const { health, state } = setup({});
		const result = await health.of(project(null));

		expect(result.state).toBe(HealthState.BbMissing);
		expect(result.detail).toContain("not linked");
		expect(state.calls).toEqual([]);
	});

	it("is unknown, never bb_missing, when bb fails in any way but 404", async () => {
		const { health } = setup({
			proj_a: new Error("HTTP 503: Service Unavailable"),
		});
		const result = await health.of(project());

		expect(result.state).toBe(HealthState.Unknown);
		expect(result.detail).toContain("503");
	});

	it("is unknown when bb does not answer in time, and says so", async () => {
		const { health, state } = setup({ proj_a: ["host_x"] }, { timeoutMs: 10 });

		state.hang = true;

		const result = await health.of(project());

		expect(result.state).toBe(HealthState.Unknown);
		expect(result.detail).toContain("did not answer");
	});

	it("asks bb once per bb project id for 60 s, shared by projects on the same bb project", async () => {
		const { health, state } = setup({ proj_a: ["host_x"], proj_b: ["host_x"] });

		await health.of(project("proj_a"));
		await health.of({ id: "p2", prefix: "XYZ", bbProjectId: "proj_a" });
		await health.of(project("proj_b"));
		state.clock = 59_999;
		await health.of(project("proj_a"));

		expect(state.calls).toEqual(["proj_a", "proj_b"]);

		state.clock = 60_000;
		await health.of(project("proj_a"));

		expect(state.calls).toEqual(["proj_a", "proj_b", "proj_a"]);
	});

	it("keeps an outage for the same 60 s, so a down bb is not asked on every reload", async () => {
		const { health, state } = setup({ proj_a: new Error("fetch failed") });

		await health.of(project());
		await health.of(project());

		expect(state.calls).toHaveLength(1);
	});

	it("sees a machine change at once, as only the bb lookup is cached", async () => {
		const sources = { proj_a: ["host_x"] };
		let machine: string | null = null;
		const health = projectHealth({
			sourceHosts: async (id) => sources[id as "proj_a"] ?? [],
			machineOf: () => machine,
			now: () => 0,
		});

		expect((await health.of(project())).state).toBe(HealthState.Ok);
		machine = "host_srv";
		expect((await health.of(project())).state).toBe(
			HealthState.NoSourceOnMachine,
		);
	});
});

describe("the Hermes project (ADR 0071)", () => {
	it("is hermes, not bb_missing, without a bb project, and asks bb nothing", async () => {
		const { health, state } = setup({}, { hermes: (id) => id === "p1" });

		expect(await health.of(project(null))).toEqual({
			state: HealthState.Hermes,
			detail: HERMES_DETAIL,
		});
		expect(state.calls).toEqual([]);
	});
});
