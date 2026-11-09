import { describe, expect, it, vi } from "vitest";
import { fakeSettings } from "../../test/fakes/ports.js";
import type { ExecResult } from "../git/index.js";
import { Delivery } from "../settings/index.js";
import { baseRefOf, fetchBase } from "./base-ref.js";

const pr = {
	...fakeSettings,
	delivery: Delivery.Pr,
	remote: "origin",
	base: "main",
};
const local = { ...fakeSettings, delivery: Delivery.Merge, base: "main" };
const result = (ok: boolean, output = ""): ExecResult => ({
	ok,
	code: ok ? 0 : 1,
	stdout: "",
	output,
});
const gitWith = (...answers: ExecResult[]) => {
	const exec = vi.fn(async () => answers.shift() ?? result(true));

	return { exec, ports: { git: { exec } } as never };
};

describe("baseRefOf", () => {
	it("is the remote base with delivery pr and the local base with a local merge", () => {
		expect(baseRefOf(pr)).toBe("origin/main");
		expect(baseRefOf(local)).toBe("main");
	});
});

describe("fetchBase", () => {
	it("does nothing for a local merge", async () => {
		const { exec, ports } = gitWith();

		await fetchBase(ports, "/repo", local);

		expect(exec).not.toHaveBeenCalled();
	});

	it("fetches the base from the remote with delivery pr", async () => {
		const { exec, ports } = gitWith(result(true));

		await fetchBase(ports, "/repo", pr);

		expect(exec).toHaveBeenCalledWith(
			"git",
			["fetch", "origin", "main"],
			"/repo",
			undefined,
		);
	});

	it("tries again when a task starting at the same time holds the ref lock", async () => {
		const { exec, ports } = gitWith(
			result(
				false,
				"error: cannot lock ref 'refs/remotes/origin/main': is at a but expected b",
			),
			result(true),
		);

		await fetchBase(ports, "/repo", pr);

		expect(exec).toHaveBeenCalledTimes(2);
	});

	it("fails visibly on any other error, without retrying", async () => {
		const { exec, ports } = gitWith(
			result(false, "fatal: 'origin' does not appear to be a git repository"),
		);

		await expect(fetchBase(ports, "/repo", pr)).rejects.toThrow(
			/could not fetch origin\/main/,
		);
		expect(exec).toHaveBeenCalledTimes(1);
	});
});
