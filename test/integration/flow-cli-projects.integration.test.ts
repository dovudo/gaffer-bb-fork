import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { applySnapshot } from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { idleTaskIn } from "../fakes/versioned-tasks.js";
import { securityReviewEdit } from "../fixtures/security-review.js";

const fresh = versionedClis();
const abc = (...args: string[]) => ["flow", ...args, "--project", "ABC"];

describe("flow commands with two projects", () => {
	it("use per-project version numbers, never the global id", async () => {
		const cli = fresh();
		const other = cli.store.createProject({ prefix: "XYZ", name: "Other" });
		const xyz = cli.store.addFlowVersion(other.id, JSON.stringify(KANBAN_SPEC));
		const v1Spec = securityReviewEdit(KANBAN_SPEC);
		await applySnapshot(cli, "ABC", v1Spec, null);
		await idleTaskIn(cli, "review");
		const v2Spec = { ...KANBAN_SPEC, name: "second" };
		await applySnapshot(cli, "ABC", v2Spec, 1);
		const [v1, v2] = cli.store.listFlowVersions(cli.project.id);

		expect([v1?.id, v2?.id]).toEqual([2, 3]);
		expect((await cli.json(abc("show"))).body).toMatchObject({
			version: 2,
			spec: v2Spec,
		});
		expect((await cli.json(abc("history"))).body).toMatchObject({
			versions: [
				{ version: 1, id: 2 },
				{ version: 2, id: 3 },
			],
			pins: [{ key: "ABC-1", flowVersionId: 2 }],
		});
		expect((await cli.run(abc("history"))).stdout?.split("\n")[2]).toMatch(
			/^1 .* 1 *$/u,
		);

		const rolled = await cli.json(abc("rollback", "1", "--base", "2"));
		const v3 = cli.store.latestFlowVersion(cli.project.id);

		expect(rolled.body).toMatchObject({ target: 1, version: 3, stored: true });
		expect(v3 && JSON.parse(v3.spec)).toEqual(v1Spec);
		expect(cli.store.latestFlowVersion(other.id)).toEqual(xyz);
	});
});
