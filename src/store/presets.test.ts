import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const preset = {
	name: "builder",
	providerId: "claude",
	modelId: "sonnet",
	reasoningLevel: "low",
	permissionMode: "auto",
	environmentKind: "worktree",
	instructions: "build it",
};

describe("presets", () => {
	it("saves, upserts by name, lists and deletes", () => {
		const store = openStore();
		const saved = store.savePreset(preset);

		expect(saved).toMatchObject({ baseBranch: null, machineId: null });
		expect(store.getPreset("builder")).toEqual(saved);

		const changed = store.savePreset({
			...preset,
			modelId: "opus",
			baseBranch: "main",
			machineId: "m1",
		});

		expect(changed).toMatchObject({
			id: saved.id,
			modelId: "opus",
			baseBranch: "main",
			machineId: "m1",
		});
		store.savePreset({ ...preset, name: "alpha" });
		expect(store.listPresets().map((p) => p.name)).toEqual([
			"alpha",
			"builder",
		]);
		expect(store.deletePreset("builder")).toBe(true);
		expect(store.deletePreset("builder")).toBe(false);
		expect(store.getPreset("builder")).toBeUndefined();
	});

	it("rejects incomplete presets", () => {
		const store = openStore();

		expect(() => store.savePreset({ name: "x" })).toThrow();
	});
});
