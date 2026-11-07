import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { addVersion } from "../fakes/versioned-tasks.js";
import { securityReviewEdit } from "../fixtures/security-review.js";

const fresh = versionedClis();
const flow = (...args: string[]) => ["flow", ...args, "--project", "ABC"];

describe("recovering from a corrupt latest flow version", () => {
	it("follows show's hint: history, rollback, then show again", async () => {
		const cli = fresh();
		const v1Spec = securityReviewEdit(KANBAN_SPEC);
		addVersion(cli, v1Spec);
		cli.store.addFlowVersion(cli.project.id, "not json");

		const broken = await cli.json(flow("show"));

		expect(broken.body).toMatchObject({ error: { code: "invalid_version" } });
		expect(broken.body).toMatchObject({
			error: {
				hint: expect.stringContaining(
					"`bb gaffer-bb flow rollback <older VERSION> --base <the active VERSION from flow history> --project ABC`",
				),
			},
		});
		expect((await cli.json(flow("history"))).body).toMatchObject({
			versions: [{ version: 1, issue: null }, { version: 2 }],
		});

		const rolled = await cli.json(flow("rollback", "1", "--base", "2"));
		const shown = await cli.json(flow("show"));

		expect(rolled.body).toMatchObject({ version: 3, stored: true });
		expect(shown.body).toMatchObject({ version: 3, spec: v1Spec });
		expect(cli.published).toHaveLength(1);
	});
});
