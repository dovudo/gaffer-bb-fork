import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { rollbackHint } from "./flow-hints.js";

const fresh = versionedClis();
const rollback = (...args: string[]) => ["flow", "rollback", ...args];

// A valid v1, then a corrupt v2 stored without the engine's checks.
const corruptLatest = () => {
	const cli = fresh();
	addVersion(cli, KANBAN_SPEC);
	cli.store.addFlowVersion(cli.project.id, "not json");

	return cli;
};

describe("flow rollback with corrupt versions", () => {
	it("fails on an unreadable target with the rollback hint", async () => {
		const cli = corruptLatest();

		expect((await cli.json(rollback("2", "--base", "2"))).body).toMatchObject({
			error: { code: "invalid_version", hint: rollbackHint(undefined) },
		});
	});

	it("rolls back over a corrupt latest version", async () => {
		const cli = corruptLatest();

		expect((await cli.json(rollback("1", "--base", "2"))).body).toMatchObject({
			version: 3,
			stored: true,
		});
	});

	it("rolls back to builtin over a corrupt latest version", async () => {
		const cli = corruptLatest();

		expect(
			(await cli.json(rollback("builtin", "--base", "2"))).body,
		).toMatchObject({ target: null, version: 3, stored: true });
	});

	it("refuses a --base that is not the corrupt latest version", async () => {
		const cli = corruptLatest();

		expect((await cli.json(rollback("1", "--base", "1"))).body).toMatchObject({
			error: { code: "refused" },
		});
	});
});
