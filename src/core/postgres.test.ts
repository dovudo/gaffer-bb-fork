import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LEGACY_DATA_DIR, pluginPlace, prepareDataDir } from "./postgres.js";

const scratch = () => mkdtempSync(path.join(tmpdir(), "gaffer-pg-test-"));

describe("engine database place", () => {
	it("lives next to the plugin store, not under TMPDIR", () => {
		expect(pluginPlace("/data/plugins/gaffer-bb/data.db")).toEqual({
			port: 54342,
			dataDir: "/data/plugins/gaffer-bb/postgres",
		});
		expect(pluginPlace().dataDir).toBe(LEGACY_DATA_DIR);
		expect(pluginPlace(":memory:").dataDir).toBe(LEGACY_DATA_DIR);
	});

	it("sets aside a data dir that lost PG_VERSION but kept files", () => {
		const root = scratch();
		const dir = path.join(root, "postgres");

		mkdirSync(path.join(dir, "base"), { recursive: true });
		const prepared = prepareDataDir(dir, path.join(root, "none"), () => 7);

		expect(prepared.dataDir).toBe(dir);
		expect(existsSync(dir)).toBe(false);
		expect(existsSync(`${dir}.broken-7`)).toBe(true);
		expect(prepared.notes[0]).toMatch(/lost PG_VERSION/);
	});

	it("leaves a healthy data dir alone", () => {
		const root = scratch();
		const dir = path.join(root, "postgres");

		mkdirSync(dir);
		writeFileSync(path.join(dir, "PG_VERSION"), "17\n");

		expect(prepareDataDir(dir, path.join(root, "none"))).toEqual({
			dataDir: dir,
			notes: [],
		});
	});

	it("moves a healthy legacy data dir once", () => {
		const root = scratch();
		const legacy = path.join(root, "legacy");
		const dir = path.join(root, "postgres");

		mkdirSync(legacy);
		writeFileSync(path.join(legacy, "PG_VERSION"), "17\n");

		const prepared = prepareDataDir(dir, legacy);

		expect(prepared.dataDir).toBe(dir);
		expect(existsSync(path.join(dir, "PG_VERSION"))).toBe(true);
		expect(existsSync(legacy)).toBe(false);
	});

	it("does not adopt a broken legacy dir", () => {
		const root = scratch();
		const legacy = path.join(root, "legacy");
		const dir = path.join(root, "postgres");

		mkdirSync(path.join(legacy, "base"), { recursive: true });

		expect(prepareDataDir(dir, legacy).notes).toEqual([]);
		expect(existsSync(legacy)).toBe(true);
	});
});
