import { describe, expect, it } from "vitest";
import { customEdit, LINT_PARAMS } from "../../test/fixtures/custom-spec.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import { customLines } from "./custom-lines.js";

const COMMAND = { command: "npm run lint", pass: "review" };

describe("customLines", () => {
	it("names what every new custom effect runs", () => {
		expect(customLines(kanban(), customEdit(kanban()))).toEqual([
			"custom effect lint runs script .gaffer/effects/lint.mjs (timeout 600s)",
			"custom effect lintRun runs script .gaffer/effects/lint.mjs (timeout 600s)",
		]);
		expect(customLines(null, customEdit(kanban(), COMMAND))).toHaveLength(2);
	});

	it("quotes a command and shows a changed one", () => {
		const before = customEdit(kanban());
		const after = customEdit(kanban(), { ...COMMAND, timeoutSeconds: 30 });

		expect(customLines(before, after)[0]).toBe(
			'custom effect lint runs command "npm run lint" (timeout 30s)',
		);
	});

	it("skips unchanged, non-custom and unparsable effects", () => {
		const spec = customEdit(kanban());
		const broken = customEdit(kanban(), { ...LINT_PARAMS, command: "x" });

		expect(customLines(spec, spec)).toEqual([]);
		expect(customLines(null, kanban())).toEqual([]);
		expect(customLines(null, broken)).toEqual([]);
	});
});
