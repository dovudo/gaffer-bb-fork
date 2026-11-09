import { experimental_createHostEntryHarness } from "@get-bb/plugin-sdk/testing/host";
import { describe, expect, it } from "vitest";
import hostEntry from "../../host.js";

// The real contract schemas and JSON round trips of the bb.host entry (checked by tsconfig.plugin.json).
describe("host entry", () => {
	it("answers ping, exists and run", async () => {
		const harness = experimental_createHostEntryHarness(hostEntry);

		expect(await harness.experimental_call("ping", {})).toMatchObject({
			platform: process.platform,
		});
		expect(await harness.experimental_call("exists", { path: "/" })).toEqual({
			exists: true,
		});
		expect(
			await harness.experimental_call("exists", { path: "/no/such/gaffer" }),
		).toEqual({ exists: false });
		expect(
			await harness.experimental_call("run", {
				program: { file: "echo", args: ["hi"] },
				cwd: "/",
				env: {},
				timeoutMs: 10_000,
				maxBytes: 100,
			}),
		).toMatchObject({ started: true, code: 0, stdout: { text: "hi\n" } });
		await harness.experimental_dispose();
	});

	it("refuses a relative directory and an unknown field", async () => {
		const harness = experimental_createHostEntryHarness(hostEntry);

		await expect(
			harness.experimental_call("exists", { path: "relative" }),
		).rejects.toThrow();
		await expect(
			harness.experimental_call("run", {
				program: { command: "true" },
				cwd: "/",
				env: {},
				timeoutMs: 1000,
				maxBytes: 10,
				extra: 1,
			} as never),
		).rejects.toThrow();
		await harness.experimental_dispose();
	});
});
