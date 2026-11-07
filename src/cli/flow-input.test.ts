import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { fakeThreads } from "../threads/index.js";
import { issuesFail, specFileOf } from "./flow-input.js";
import type { CliDeps } from "./types.js";

// CliDeps over the test store, reading `files` and recording every read path.
const depsOf = (files: Record<string, string>, reads: string[] = []) => {
	const cli = createTestCli();
	const deps: CliDeps = {
		store: cli.store,
		engine: () => cli.engine,
		threads: fakeThreads().threads,
		readFile: async (path) => {
			reads.push(path);

			return files[path] ?? Promise.reject(new Error("ENOENT"));
		},
		changed: () => {},
		engineStatus: () => ({ ready: true, message: null }),
	};

	return deps;
};

const ctx = { cwd: "/work" };

describe("flow input", () => {
	it("fails with file_unreadable for a missing file", async () => {
		await expect(
			specFileOf(depsOf({}), ctx, "flow.json"),
		).rejects.toMatchObject({ code: "file_unreadable" });
	});

	it("fails with invalid_json naming the file", async () => {
		const deps = depsOf({ "/work/flow.json": "{ nope" });

		await expect(specFileOf(deps, ctx, "flow.json")).rejects.toMatchObject({
			code: "invalid_json",
			message: expect.stringContaining("flow.json is not valid JSON:"),
		});
	});

	it("parses valid JSON, reading a relative path from the thread's cwd", async () => {
		const reads: string[] = [];
		const deps = depsOf({ "/work/flow.json": '{"name":"x"}' }, reads);

		expect(await specFileOf(deps, ctx, "flow.json")).toEqual({ name: "x" });
		expect(reads).toEqual(["/work/flow.json"]);
	});

	it("joins the issues and adds the hint", () => {
		expect(() =>
			issuesFail(["a: one", "b: two"], "invalid_spec", "fix"),
		).toThrow(
			expect.objectContaining({
				code: "invalid_spec",
				message: "a: one\nb: two",
				hint: "fix",
			}),
		);
	});
});
