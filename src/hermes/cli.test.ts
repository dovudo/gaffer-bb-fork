import { describe, expect, it } from "vitest";
import { cliEnv, realHermesCli } from "./cli.js";

describe("the real Hermes CLI port", () => {
	it("runs bb without the thread's identity", () => {
		expect(
			cliEnv({
				BB_CLI: "/bin/bb",
				BB_THREAD_ID: "thr_agent",
				BB_PROJECT_ID: "prj",
				BB_ENVIRONMENT_ID: "env",
				BB_SERVER_URL: "http://local",
			}),
		).toEqual({ BB_CLI: "/bin/bb", BB_SERVER_URL: "http://local" });
	});

	it("reports a missing bb as exit 127", async () => {
		const output = await realHermesCli({ BB_CLI: "/nonexistent/bb" })(
			["review"],
			5000,
		);

		expect(output.exitCode).toBe(127);
		expect(output.stderr).toContain("ENOENT");
	});
});
