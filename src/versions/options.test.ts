import { describe, expect, it } from "vitest";
import { customEdit } from "../../test/fixtures/custom-spec.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import { hasOptions, specOptions } from "./options.js";

describe("specOptions", () => {
	it("gives a custom effect no queue options", () => {
		const options = specOptions(customEdit(kanban()));

		expect(options.lint).toEqual({});
		expect(hasOptions(options.lint)).toBe(false);
	});
});
