import { describe, expect, it } from "vitest";
import { BOARD_SPEC, FACES_SPEC } from "../../test/fixtures/version-specs.js";
import { Tone } from "../flow/index.js";
import { specActions } from "./actions.js";
import { KANBAN_SPEC } from "./kanban.js";
import { labelIn } from "./label.js";
import { minimalSpec } from "./test-spec.js";

describe("labelIn", () => {
	it("reads the spec's own label first", () => {
		expect(labelIn(FACES_SPEC, "approve")).toBe("Ship it");
		expect(labelIn(BOARD_SPEC, "toSecurity")).toBe("To security");
		expect(labelIn(KANBAN_SPEC, "retry")).toBe("Try from scratch");
	});

	it("falls back to KANBAN_SPEC, then to the effect name", () => {
		expect(labelIn(minimalSpec(), "approve")).toBe("Approve & merge");
		expect(labelIn(minimalSpec(), "deploy")).toBe("deploy");
	});

	it("reads own keys only", () => {
		expect(labelIn(KANBAN_SPEC, "constructor")).toBe("constructor");
		expect(labelIn(minimalSpec(), "toString")).toBe("toString");
	});
});

describe("specActions", () => {
	it("lists the stage's actions in spec order with labels and tones", () => {
		expect(specActions(BOARD_SPEC, "security")).toEqual([
			{ effect: "toBacklog", label: "Back to backlog", tone: Tone.Secondary },
			{ effect: "redo", label: "Redo", tone: Tone.Secondary },
			{ effect: "cancel", label: "Cancel", tone: Tone.Destructive },
		]);
		expect(specActions(FACES_SPEC, "needs_human").at(-1)).toEqual({
			effect: "cancel",
			label: "Cancel",
			tone: Tone.Primary,
		});
	});

	it("gives a stage the spec lacks no actions", () => {
		expect(specActions(KANBAN_SPEC, "security")).toEqual([]);
		expect(specActions(KANBAN_SPEC, "constructor")).toEqual([]);
	});
});
