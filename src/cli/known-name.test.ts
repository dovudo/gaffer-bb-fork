import { describe, expect, it } from "vitest";
import { knownName } from "./known-name.js";
import { EFFECTS, STAGES } from "./parse.js";
import { NameKind } from "./types.js";

const error = (run: () => unknown) => {
	try {
		run();
	} catch (thrown) {
		return thrown;
	}

	return undefined;
};

describe("knownName", () => {
	it("returns built-in and pin-defined names unchanged", () => {
		const effect = knownName(NameKind.Effect, EFFECTS, ["triage"]);

		expect(effect("markMerged")).toBe("markMerged");
		expect(effect("triage")).toBe("triage");
		expect(knownName(NameKind.Stage, STAGES, ["security"])("security")).toBe(
			"security",
		);
	});

	it("names the built-ins, then the pin's own names, for an unknown name", () => {
		const stage = knownName(NameKind.Stage, STAGES, ["review", "security"]);

		expect(error(() => stage("x"))).toMatchObject({
			message: "unknown stage: x",
			code: "invalid_value",
			hint: `one of: ${[...STAGES, "security"].join(", ")}`,
		});
	});

	it("gives today's parse error with no extras", () => {
		const effect = knownName(NameKind.Effect, EFFECTS, []);

		expect(error(() => effect("fly"))).toMatchObject({
			message: "unknown effect: fly",
			code: "invalid_value",
			hint: `one of: ${EFFECTS.join(", ")}`,
		});
	});

	it("passes any name when the pin is unreadable", () => {
		expect(knownName(NameKind.Effect, EFFECTS, undefined)("fly")).toBe("fly");
	});
});
