import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { Stage } from "../store/index.js";
import { versionEntry } from "../versions/index.js";

const history = ["flow", "history"];
const fresh = versionedClis();
const kanban = JSON.stringify(KANBAN_SPEC);

// The text table's rows, cells split on runs of two or more spaces.
const rowsOf = (stdout: string | undefined) =>
	(stdout ?? "").split("\n").map((line) => line.split(/ {2,}/u));

describe("flow history", () => {
	it("lists only the active built-in row on a fresh project", async () => {
		const cli = fresh();

		expect(rowsOf((await cli.run(history)).stdout)).toEqual([
			["VERSION", "CREATED", "TASKS", "STATE"],
			["builtin", "0", "active"],
		]);
	});

	it("counts pins and marks an invalid latest version", async () => {
		const cli = fresh();
		cli.addTask("on builtin");
		const v1 = cli.store.addFlowVersion(cli.project.id, kanban);
		cli.addTask("on v1");
		const v2 = cli.store.addFlowVersion(cli.project.id, "not json");
		const rows = rowsOf((await cli.run(history)).stdout);
		const json = await cli.json(history);

		expect(rows[1]).toEqual(["builtin", "1"]);
		expect(rows[2]).toEqual(["1", v1.createdAt, "1"]);
		expect(rows[3]?.slice(0, 3)).toEqual(["2", v2.createdAt, "0"]);
		expect(rows[3]?.[3]).toMatch(
			/^active; invalid: flow version 2 of project/u,
		);
		expect(json.body).toMatchObject({
			versions: [versionEntry(v1), versionEntry(v2)],
			pins: [
				{ key: "ABC-1", flowVersionId: null },
				{ key: "ABC-2", flowVersionId: v1.id },
			],
		});
	});

	it("marks an older bad version invalid but not active", async () => {
		const cli = fresh();
		cli.store.addFlowVersion(cli.project.id, "not json");
		cli.store.addFlowVersion(cli.project.id, kanban);
		const rows = rowsOf((await cli.run(history)).stdout);

		expect(rows[2]?.[3]).toMatch(/^invalid: flow version 1/u);
		expect(rows[3]?.[3]).toBe("active");
	});

	it("counts done and canceled tasks pinned to a version", async () => {
		const cli = fresh();
		cli.store.addFlowVersion(cli.project.id, kanban);
		cli.addTask("open");
		cli.store.setStage(cli.addTask("closed").id, Stage.Canceled);

		expect(rowsOf((await cli.run(history)).stdout)[2]?.[2]).toBe("2");
	});
});
