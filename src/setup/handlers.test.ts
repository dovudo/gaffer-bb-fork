import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { setupContract } from "./contract.js";

describe("setup handlers", () => {
	it("refuses an invalid spec without storing a version", async () => {
		const test = createTestBoard();
		const input = {
			trackerId: test.projectId,
			spec: { name: "x" },
			baseVersion: null,
		};
		const result = await test.handlers.setupApply(input);

		expect(result.ok).toBe(false);
		expect(test.store.listFlowVersions(test.projectId)).toEqual([]);
		expect(test.settles.count).toBe(0);
	});

	it("answers STARTING while the engine starts", async () => {
		const test = createTestBoard();
		test.state.up = false;
		const input = {
			trackerId: test.projectId,
			spec: KANBAN_SPEC,
			baseVersion: null,
		};

		expect(await test.handlers.setupApply(input)).toEqual({
			ok: false,
			issues: ["Gaffer engine is starting"],
		});
	});

	it("returns outputs that parse against the contract", async () => {
		const test = createTestBoard();
		const trackerId = test.projectId;
		const contract = setupContract;
		const preview = await test.handlers.flowPreview({
			trackerId,
			spec: KANBAN_SPEC,
		});
		const settings = test.handlers.projectSettings({ trackerId });

		expect(() => {
			contract.setupState.output.parse(test.handlers.setupState({ trackerId }));
			contract.flowPreview.output.parse(preview);
			contract.projectSettings.output.parse(settings);
		}).not.toThrow();
	});
});
