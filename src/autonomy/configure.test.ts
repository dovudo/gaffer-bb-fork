import { describe, expect, it } from "vitest";
import { autonomyConfiguration } from "./configure.js";

const builder = { role: "builder", autonomy: "strict", taskKey: "ABC-12" };

describe("autonomyConfiguration", () => {
	it("gives a builder thread the rules for its task", () => {
		const result = autonomyConfiguration(builder);

		expect(result.tools).toEqual([]);
		expect(result.skills).toEqual([]);
		expect(result.instructions).toContain("Autonomy rules for task ABC-12");
		expect(result.instructions).toContain("DECISIONS.md");
		expect(result.instructions).toContain("bb gaffer-bb ask ABC-12 --question");
		expect(result.instructions?.length).toBeLessThan(4096);
	});

	it.each([
		["a thread with no metadata", {}],
		["another role", { ...builder, role: "reviewer" }],
		["autonomy off", { ...builder, autonomy: "off" }],
		["a forged task key", { ...builder, taskKey: "ABC-1; rm -rf /" }],
		["a non-string key", { ...builder, taskKey: 12 }],
	])("gives %s nothing", (_name, metadata) => {
		expect(autonomyConfiguration(metadata)).toEqual({ tools: [], skills: [] });
	});
});
