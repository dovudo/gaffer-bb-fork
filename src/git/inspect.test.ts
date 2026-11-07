import { describe, expect, it } from "vitest";
import { fakeExec } from "../../test/fakes/exec.js";
import {
	aheadCount,
	commitAll,
	commitLines,
	diffStat,
	isDirty,
} from "./inspect.js";
import { numstat } from "./numstat.js";

describe("inspect", () => {
	it("is dirty when status prints something", async () => {
		expect(
			await isDirty(fakeExec({ status: { output: " M a\n" } }).exec, "/wt"),
		).toBe(true);
		expect(await isDirty(fakeExec().exec, "/wt")).toBe(false);
	});

	it("commits everything with the Gaffer identity", async () => {
		const { exec, commands } = fakeExec();

		await commitAll(exec, "/wt", "msg");

		expect(commands).toEqual([
			"git 'add' '-A'",
			"git '-c' 'user.name=Gaffer' '-c' 'user.email=gaffer@localhost' 'commit' '--no-verify' '-m' 'msg'",
		]);
	});

	it("counts commits ahead of base", async () => {
		const { exec, commands } = fakeExec({ "rev-list": { output: "3\n" } });

		expect(await aheadCount(exec, "/wt", "main")).toBe(3);
		expect(commands[0]).toBe("git 'rev-list' '--count' 'main..HEAD'");
	});

	it("lists commit lines without blanks", async () => {
		const { exec } = fakeExec({ log: { output: "abc one\n\ndef two\n" } });

		expect(await commitLines(exec, "/wt", "main")).toEqual([
			"abc one",
			"def two",
		]);
	});

	it("diffs against the merge base", async () => {
		const { exec, commands } = fakeExec({ "--stat": { output: " a | 1 +\n" } });

		expect(await diffStat(exec, "/wt", "main")).toBe("a | 1 +");
		expect(commands[0]).toBe("git 'diff' '--stat' 'main...HEAD'");
	});

	it("parses numstat, binary files count as zero", async () => {
		const { exec } = fakeExec({
			"--numstat": { output: "2\t1\ta.ts\n-\t-\timg.png\n" },
		});

		expect(await numstat(exec, "/wt", "main")).toEqual([
			{ path: "a.ts", added: 2, deleted: 1 },
			{ path: "img.png", added: 0, deleted: 0 },
		]);
	});

	it("throws when git fails", async () => {
		const { exec } = fakeExec({ status: { ok: false, output: "boom" } });

		await expect(isDirty(exec, "/wt")).rejects.toThrow("boom");
	});
});
