import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { createTestBoard } from "../../test/fakes/board.js";
import { defaultSettings } from "../settings/index.js";
import { writeSettingsRow } from "../store/test-db.js";
import { settingsIssues } from "./settings-issues.js";

const board = () => {
	const test = createTestBoard();
	const trackerId = test.projectId;
	const save = (patch: unknown, reset?: boolean) =>
		test.handlers.saveSettings({
			trackerId,
			patch,
			...(reset ? { reset } : {}),
		});
	const load = () => test.handlers.projectSettings({ trackerId });
	const changes = () =>
		test.published.filter((entry) => entry.channel === "gaffer-changed").length;

	return { ...test, save, load, changes };
};

describe("projectSettings and saveSettings", () => {
	it("shows the prefix and the linked bb project, read-only", () => {
		const test = board();

		expect(test.load()).toMatchObject({ prefix: "ABC", bbProjectId: null });

		test.store.setBbProjectId(test.projectId, "proj_server");

		expect(test.load().bbProjectId).toBe("proj_server");
	});

	it("shows the defaults unconfigured, then saves a patch and publishes", () => {
		const test = board();

		expect(test.load()).toMatchObject({
			configured: false,
			settings: defaultSettings,
			issue: null,
		});
		expect(test.save({ maxAttempts: 3 })).toMatchObject({
			ok: true,
			settings: { maxAttempts: 3 },
		});
		expect(test.load().configured).toBe(true);
		expect(test.changes()).toBe(1);
	});

	it("refuses an invalid patch with field issues and writes nothing", () => {
		const test = board();
		const result = test.save({ maxAttempts: 0 });

		expect(result.ok === false && result.issues[0]?.field).toBe("maxAttempts");
		expect(test.load().configured).toBe(false);
		expect(test.changes()).toBe(0);
	});

	it("round-trips a multi-line runbook, clears it with null and refuses one over 8000 characters", () => {
		const test = board();
		const runbook = "Run make dev\n\nLogs: /var/log/app.log\nDo not touch prod";

		expect(test.save({ runbook })).toMatchObject({
			ok: true,
			settings: { runbook },
		});
		expect(test.load().settings?.runbook).toBe(runbook);

		const over = test.save({ runbook: "x".repeat(8001) });

		expect(over.ok === false && over.issues[0]?.field).toBe("runbook");
		expect(test.load().settings?.runbook).toBe(runbook);
		expect(test.save({ runbook: null })).toMatchObject({
			ok: true,
			settings: { runbook: null },
		});
	});

	it("round-trips the human check and refuses a value that is neither always nor gated", () => {
		const test = board();

		expect(test.save({ humanCheck: "gated" })).toMatchObject({
			ok: true,
			settings: { humanCheck: "gated" },
		});
		expect(test.load().settings?.humanCheck).toBe("gated");

		const bad = test.save({ humanCheck: "never" });

		expect(bad.ok === false && bad.issues[0]?.field).toBe("humanCheck");
		expect(test.load().settings?.humanCheck).toBe("gated");
	});

	it("round-trips verify, configures with {} and resets to the defaults", () => {
		const test = board();
		const verify = [{ name: "a", run: "b" }];

		expect(test.save({ verify })).toMatchObject({
			ok: true,
			settings: { verify },
		});
		expect(test.save({}).ok).toBe(true);
		expect(test.save({}, true)).toEqual({
			ok: true,
			settings: defaultSettings,
		});
	});

	it("gives an invalid row null settings, refuses a patch over it and lets reset repair it", () => {
		const test = board();
		writeSettingsRow(test.db, test.projectId, "not json");
		const loaded = test.load();
		const patched = test.save({ maxAttempts: 3 });

		expect(loaded.settings).toBeNull();
		expect(loaded.issue?.field).toBe("");
		expect(
			patched.ok === false && patched.issues.map((issue) => issue.field),
		).toEqual([""]);
		expect(test.save({}, true)).toEqual({
			ok: true,
			settings: defaultSettings,
		});
	});
});

describe("settingsIssues", () => {
	it("maps zod paths, an invalid row and rethrows anything else", () => {
		const zod = new ZodError([
			{
				code: "custom",
				path: ["verify", 0, "name"],
				message: "bad name",
				input: "",
			},
			{ code: "custom", path: [], message: "bad row", input: "" },
		]);
		const test = board();
		writeSettingsRow(test.db, test.projectId, "not json");
		const invalid = (() => {
			try {
				test.store.getSettings(test.projectId);
			} catch (error) {
				return error;
			}
		})();

		expect(settingsIssues(zod).map((issue) => issue.field)).toEqual([
			"verify.0.name",
			"",
		]);
		expect(settingsIssues(invalid)).toHaveLength(1);
		expect(() => settingsIssues(new Error("SQLITE_BUSY"))).toThrow(
			"SQLITE_BUSY",
		);
	});
});
