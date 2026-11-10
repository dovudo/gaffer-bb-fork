import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { defaultSettings } from "./defaults.js";
import { issueText } from "./issue.js";
import { mergePatch, resolveSettings } from "./resolve.js";

const firstPath = (work: () => unknown) => {
	try {
		work();
	} catch (error) {
		return error instanceof ZodError ? error.issues[0]?.path : "not zod";
	}

	return "no error";
};

describe("resolveSettings", () => {
	it("resolves no overrides to the defaults", () => {
		expect(resolveSettings({})).toEqual(defaultSettings);
		expect(defaultSettings).toMatchObject({
			base: "main",
			verify: [],
			repoPath: null,
			presetName: null,
		});
	});

	it("reads a stored row without humanCheck as always and validates a stored one", () => {
		expect(resolveSettings({}).humanCheck).toBe("always");
		expect(defaultSettings.humanCheck).toBe("always");
		expect(resolveSettings({ humanCheck: "gated" }).humanCheck).toBe("gated");
		expect(() => resolveSettings({ humanCheck: "never" })).toThrow(ZodError);
		expect(firstPath(() => resolveSettings({ humanCheck: 1 }))).toEqual([
			"humanCheck",
		]);
	});

	it("reads a stored row without a runbook as none, and validates a stored one", () => {
		expect(resolveSettings({}).runbook).toBeNull();
		expect(defaultSettings.runbook).toBeNull();
		expect(resolveSettings({ runbook: "Run it" }).runbook).toBe("Run it");
		expect(resolveSettings({ runbook: "x".repeat(8000) }).runbook).toHaveLength(
			8000,
		);
		expect(() => resolveSettings({ runbook: "x".repeat(8001) })).toThrow(
			ZodError,
		);
		expect(() => resolveSettings({ runbook: "" })).toThrow(ZodError);
		expect(() => resolveSettings({ runbook: 5 })).toThrow(ZodError);
		expect(
			firstPath(() => resolveSettings({ runbook: "x".repeat(8001) })),
		).toEqual(["runbook"]);
	});

	it("rejects unknown keys, bad values and values that are not objects", () => {
		expect(() => resolveSettings({ bogus: 1 })).toThrow(ZodError);
		expect(firstPath(() => resolveSettings([]))).toEqual([]);
		expect(() => resolveSettings({ worktreeRoot: "rel" })).toThrow(
			"must be an absolute path",
		);
		expect(() =>
			resolveSettings({
				verify: [
					{ name: "a", run: "x" },
					{ name: "a", run: "y" },
				],
			}),
		).toThrow("verify names must be unique");
	});

	it("names the path of a bad value", () => {
		try {
			resolveSettings({ verify: [{ name: "", run: "x" }] });
		} catch (error) {
			expect(error instanceof ZodError && issueText(error)).toMatch(
				/^verify\.0\.name /,
			);
		}

		expect.assertions(1);
	});
});

describe("mergePatch", () => {
	it("keeps unset fields, replaces the verify list and clears with null", () => {
		const stored = {
			base: "dev",
			presetName: "p",
			verify: [{ name: "tests", run: "npm test" }],
		};
		const merged = mergePatch(stored, {
			verify: [{ name: "lint", run: "x" }],
			presetName: null,
		});

		expect(resolveSettings(merged)).toMatchObject({
			base: "dev",
			presetName: null,
			verify: [{ name: "lint", run: "x" }],
		});
	});

	it("ignores undefined patch values", () => {
		expect(
			mergePatch({ base: "dev" }, { base: undefined, presetName: "p" }),
		).toEqual({ base: "dev", presetName: "p" });
	});

	it("repairs a bad stored field and keeps unknown keys for validation", () => {
		expect(
			resolveSettings(mergePatch({ maxAttempts: 0 }, { maxAttempts: 3 })),
		).toMatchObject({ maxAttempts: 3 });
		expect(mergePatch({ bogus: 1 }, { base: "dev" })).toEqual({
			bogus: 1,
			base: "dev",
		});
	});

	it.each([[[]], [null], [3]])(
		"refuses stored %j with an empty path",
		(stored) => {
			expect(firstPath(() => mergePatch(stored, { base: "dev" }))).toEqual([]);
		},
	);
});

describe("delivery settings (ADR 0042)", () => {
	it("reads a row stored before they existed as the local merge with no auto-approve", () => {
		expect(
			resolveSettings({ base: "dev", machineId: "host_srv" }),
		).toMatchObject({
			base: "dev",
			machineId: "host_srv",
			delivery: "merge",
			remote: "origin",
			autoApprove: "off",
		});
	});

	it("refuses when-green with a local merge, naming the field to change", () => {
		expect(() => resolveSettings({ autoApprove: "when-green" })).toThrow(
			"when-green needs delivery pr",
		);
		expect(() =>
			resolveSettings({ delivery: "merge", autoApprove: "when-green" }),
		).toThrow(ZodError);
		expect(
			firstPath(() => resolveSettings({ autoApprove: "when-green" })),
		).toEqual(["autoApprove"]);
	});

	it("allows when-green with delivery pr, and checks the remote name", () => {
		expect(
			resolveSettings({ delivery: "pr", autoApprove: "when-green" }),
		).toMatchObject({ delivery: "pr", autoApprove: "when-green" });
		expect(() => resolveSettings({ remote: "has space" })).toThrow(
			"must be a git remote name",
		);
		expect(() => resolveSettings({ delivery: "ftp" })).toThrow(ZodError);
	});
});
