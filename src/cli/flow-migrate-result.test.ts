import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { migrateAgain } from "./flow-hints.js";
import { migrateReply } from "./flow-migrate-result.js";

const fresh = versionedClis();

describe("migrate reply", () => {
	it("asks to run again while tasks drain", () => {
		const cli = fresh();
		const result = migrateReply(
			false,
			cli.project,
			{
				ok: true,
				version: 2,
				migrated: [],
				displaced: ["ABC-1"],
				draining: ["ABC-2"],
				unfinished: [],
			},
			undefined,
		);

		expect(result.stdout).toBe(
			`Migrated ABC to version 2\ndisplaced: ABC-1\ndraining: ABC-2\n${migrateAgain("ABC")}`,
		);
	});
});
