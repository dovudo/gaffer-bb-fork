import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { defaultSettings } from "../settings/index.js";
import { selectSettings } from "./sql.js";
import { openDatabase, openStore, writeSettingsRow } from "./test-db.js";

const setup = () => {
	const database = openDatabase();
	const store = openStore(database);
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const corrupt = (data: string) =>
		writeSettingsRow(database, project.id, data);
	const stored = () => database.prepare(selectSettings).get(project.id);

	return { store, id: project.id, corrupt, stored };
};

describe("project settings", () => {
	it("shows the defaults until a row is written, even an empty one", () => {
		const { store, id } = setup();

		expect(store.getSettings(id)).toEqual(defaultSettings);
		expect(store.settingsConfigured(id)).toBe(false);

		store.updateSettings(id, {}, true);

		expect(store.settingsConfigured(id)).toBe(true);
		expect(store.getSettings(id)).toEqual(defaultSettings);
	});

	it("persists patches over the stored row", () => {
		const { store, id } = setup();
		store.updateSettings(id, { base: "dev", presetName: "p" });
		store.updateSettings(id, { presetName: null, maxAttempts: 5 });

		expect(store.getSettings(id)).toMatchObject({
			base: "dev",
			presetName: null,
			maxAttempts: 5,
		});
	});

	it("throws a raw zod error for an invalid patch and writes nothing", () => {
		const { store, id } = setup();
		store.updateSettings(id, { base: "dev" });

		expect(() => store.updateSettings(id, { maxAttempts: 0 })).toThrow(
			ZodError,
		);
		expect(() => store.updateSettings(id, { bogus: 1 })).toThrow(ZodError);
		expect(store.getSettings(id).base).toBe("dev");
	});

	it.each([
		["not json", "data is not valid JSON"],
		['{"bogus":1}', 'Unrecognized key: "bogus"'],
		["[]", "expected record"],
	])("offers only reset for the row %s", (data, detail) => {
		const { store, id, corrupt } = setup();
		corrupt(data);

		const read = () => store.getSettings(id);

		expect(read).toThrow(`settings of project ABC are invalid: `);
		expect(read).toThrow(detail);
		expect(read).toThrow(
			/run bb gaffer-bb settings set --project ABC --reset$/,
		);
		expect(() => store.updateSettings(id, { base: "dev" })).toThrow("--reset");
	});

	it("repairs an unknown-key row only with reset", () => {
		const { store, id, corrupt } = setup();
		corrupt('{"bogus":1,"base":"dev"}');

		expect(store.updateSettings(id, { presetName: "p" }, true)).toMatchObject({
			base: "main",
			presetName: "p",
		});
	});

	it("names the flag of a bad field, and a patch of that field repairs it", () => {
		const { store, id, corrupt } = setup();
		corrupt('{"maxAttempts":0,"base":"dev"}');

		const message = () => {
			try {
				store.getSettings(id);
			} catch (error) {
				return error instanceof Error ? error.message : "";
			}

			return "";
		};

		expect(message()).toMatch(
			/^settings of project ABC are invalid: --max-attempts: .*; run bb gaffer-bb settings set --project ABC --reset, or set --max-attempts$/,
		);
		expect(message()).not.toContain("maxAttempts");
		expect(store.updateSettings(id, { maxAttempts: 3 })).toMatchObject({
			base: "dev",
			maxAttempts: 3,
		});

		corrupt('{"presetName":""}');

		expect(message()).toContain("or set --preset");
	});

	it("stores only the given fields with reset over a bad row", () => {
		const { store, id, corrupt, stored } = setup();
		corrupt('{"maxAttempts":0,"base":"dev"}');
		store.updateSettings(id, { base: "next" }, true);

		expect(stored()).toEqual({ data: '{"base":"next"}' });
		expect(store.getSettings(id)).toEqual({ ...defaultSettings, base: "next" });
	});

	it("passes through a failure that is not about the stored data", () => {
		const { store, id } = setup();
		const parse = vi.spyOn(JSON, "parse").mockImplementation(() => {
			throw new TypeError("boom");
		});

		expect(() => store.getSettings(id)).toThrow(/^boom$/);
		expect(parse).toHaveBeenCalled();
	});

	it("drops the row with its project and refuses unknown projects", () => {
		const { store, id, stored } = setup();
		store.updateSettings(id, { base: "dev" });
		store.deleteProject(id);

		expect(stored()).toBeUndefined();

		for (const work of [
			() => store.getSettings("missing"),
			() => store.settingsConfigured("missing"),
			() => store.updateSettings("missing", {}),
		]) {
			expect(work).toThrow("project missing not found");
		}

		expect(() => store.settingsConfigured(id)).toThrow("not found");
	});
});
