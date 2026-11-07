import { describe, expect, it } from "vitest";
import { flowContract } from "./contract-flow.js";

describe("flow contract", () => {
	it("takes a spec as any JSON and a mode from ApplyMode", () => {
		const input = flowContract.applyFlow.input;

		expect(
			input.parse({ projectId: "p", spec: { anything: 1 }, mode: "drain" }),
		).toEqual({ projectId: "p", spec: { anything: 1 }, mode: "drain" });
		expect(
			input.safeParse({ projectId: "p", spec: {}, mode: "replace" }).success,
		).toBe(false);
	});

	it("answers results or issues", () => {
		const outcome = {
			migrated: [],
			displaced: [],
			draining: [],
			unfinished: [],
		};

		expect(
			flowContract.migrateFlow.output.safeParse({
				ok: true,
				version: null,
				...outcome,
			}).success,
		).toBe(true);
		expect(
			flowContract.applyFlow.output.safeParse({ ok: false, issues: ["x"] })
				.success,
		).toBe(true);
		expect(
			flowContract.applyFlow.output.safeParse({ ok: true, version: 1 }).success,
		).toBe(false);
	});
});
