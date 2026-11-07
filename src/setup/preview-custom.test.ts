import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { customEdit } from "../../test/fixtures/custom-spec.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import { flowPreview } from "./preview.js";

describe("flowPreview of a custom effect", () => {
	it("lists the added effect and what it runs", async () => {
		const test = createTestBoard();
		const preview = await flowPreview(
			test.ports,
			test.projectId,
			customEdit(kanban()),
		);

		expect(preview.ok && preview.changes).toEqual(
			expect.arrayContaining([
				"added effect lint",
				"custom effect lint runs script .gaffer/effects/lint.mjs (timeout 600s)",
			]),
		);
	});
});
