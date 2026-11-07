import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { customPorts, LINT } from "../../test/fakes/custom-ports.js";
import { exitWith } from "../../test/fakes/scripts.js";
import { StageName } from "../flow/index.js";
import { customEffect } from "./custom.js";
import { sha256 } from "./custom-subject.js";

const run = async (ports: ReturnType<typeof customPorts>, params = LINT) =>
	characterize(customEffect(ports.ports, params), {
		...RICH_BASE,
		taskId: ports.taskId,
	});

describe("custom", () => {
	it("passes on exit 0 with a script from the root, in the worktree", async () => {
		const setup = customPorts();
		const result = await run(setup);

		expect(result.goto).toBe("review");
		expect(result.data?.reason).toBeNull();
		expect(result.steps).toEqual([
			"settings",
			"custom cwd",
			"custom: script lint",
			"note: custom script lint passed",
		]);
		expect(setup.ports.comment).toHaveBeenCalledWith(
			setup.taskId,
			"Gaffer: custom script lint passed",
		);
		expect(setup.requests).toEqual([
			{
				program: { scriptPath: "/repo/.gaffer/effects/lint.mjs" },
				cwd: "/repo/.worktrees/t1",
				env: {
					GAFFER_TASK_ID: setup.taskId,
					GAFFER_TASK_KEY: "ABC-1",
					GAFFER_PROJECT: "ABC",
					GAFFER_REPO_PATH: "/repo",
					GAFFER_WORKTREE: "/repo/.worktrees/t1",
					GAFFER_STEP_KEY: "custom: script lint",
					GAFFER_STEP_ID: sha256("custom: script lint").slice(0, 16),
					GAFFER_TIMEOUT_SECONDS: "600",
				},
				timeoutMs: 600_000,
				maxBytes: 8192,
			},
		]);
		expect([result.limit, result.group]).toEqual([undefined, undefined]);
	});

	it("goes to fail with the body as reason on a non-zero exit", async () => {
		const setup = customPorts([exitWith(2, "bad line\n")]);
		const result = await run(setup);
		const body = "custom script lint failed: exit 2: bad line";

		expect(result.goto).toBe("building");
		expect(result.data?.reason).toBe(body);
		expect(setup.requests).toHaveLength(1);
		expect(setup.ports.comment).toHaveBeenCalledWith(
			setup.taskId,
			`Gaffer: ${body}`,
		);
	});

	it("goes to needs_human without fail", async () => {
		const { fail: _fail, ...noFail } = LINT;
		const result = await run(customPorts([exitWith(1)]), noFail);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toBe("custom script lint failed: exit 1");
	});

	it("parks a timeout", async () => {
		const setup = customPorts([{ ...exitWith(0), timedOut: true }]);
		const result = await run(setup);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(setup.ports.comment).toHaveBeenCalledWith(
			setup.taskId,
			"Gaffer: custom script lint failed: timed out after 600s",
		);
	});
});
