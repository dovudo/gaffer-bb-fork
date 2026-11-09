import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { PICK_PROJECT } from "./all-tracker.js";

const board = () => {
	const test = createTestBoard();
	const link = (tracker: string, bbProjectId: string) =>
		test.handlers.projectLink({ tracker, bbProjectId });
	const changes = () =>
		test.published.filter((entry) => entry.channel === "gaffer-changed").length;

	return { ...test, link, changes };
};

describe("projectLink", () => {
	it("links by project id or prefix and publishes one change", async () => {
		const test = board();
		const answer = await test.link(test.projectId, "proj_server");

		expect(answer).toEqual({
			bbProjectId: "proj_server",
			changed: true,
			warning: null,
		});
		expect(test.store.getProject(test.projectId)?.bbProjectId).toBe(
			"proj_server",
		);
		expect(test.changes()).toBe(1);
		expect(await test.link("ABC", "proj_other")).toMatchObject({
			changed: true,
		});
	});

	it("repeating the link changes and publishes nothing", async () => {
		const test = board();

		await test.link(test.projectId, "proj_server");
		const again = await test.link(test.projectId, "proj_server");

		expect(again.changed).toBe(false);
		expect(test.changes()).toBe(1);
	});

	it("refuses an unknown project and the all tracker", async () => {
		const test = board();

		await expect(test.link("NOPE", "proj_server")).rejects.toThrow(
			"Gaffer: project NOPE not found",
		);
		expect(() =>
			test.handlers.projectLink({ tracker: "all", bbProjectId: "proj_server" }),
		).toThrow(PICK_PROJECT);
	});

	it("refuses a malformed bb project id", async () => {
		const test = board();

		await expect(test.link(test.projectId, "personal")).rejects.toThrow(
			"Gaffer: not a bb project id",
		);
		expect(test.changes()).toBe(0);
	});

	it("refuses while a task is in a running stage", async () => {
		const test = board();
		const task = await test.taskIn("busy", "building");

		await expect(test.link(test.projectId, "proj_server")).rejects.toThrow(
			task.key,
		);
		expect(test.store.getProject(test.projectId)?.bbProjectId).toBeNull();
		expect(test.changes()).toBe(0);
	});

	it("warns when the project's machine has no source in the new bb project", async () => {
		const test = board();

		test.ports.sourceHosts = async () => ["host_laptop"];
		test.store.updateSettings(test.projectId, { machineId: "host_server" });

		const answer = await test.link(test.projectId, "proj_server");

		expect(answer.warning).toContain("host_server");
		expect(answer.warning).toContain("project link");
	});
});
