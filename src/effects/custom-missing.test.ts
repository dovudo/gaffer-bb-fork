import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { customPorts, LINT } from "../../test/fakes/custom-ports.js";
import { StageName } from "../flow/index.js";
import { customEffect } from "./custom.js";

const parks = async (setup: ReturnType<typeof customPorts>, note: string) => {
	const result = await characterize(customEffect(setup.ports, LINT), {
		...RICH_BASE,
		taskId: setup.taskId,
	});

	expect(result.goto).toBe(StageName.NeedsHuman);
	expect(result.data?.reason).toBe(note);
	expect(setup.ports.comment).toHaveBeenCalledWith(
		setup.taskId,
		`Gaffer: ${note}`,
	);
	expect(setup.requests).toEqual([]);
};

describe("custom before the run", () => {
	it("parks a missing script without running it", async () => {
		await parks(
			customPorts([], ["/repo/.gaffer/effects/lint.mjs"]),
			"custom script lint failed: script .gaffer/effects/lint.mjs not found in /repo",
		);
	});

	it("parks a missing working directory", async () => {
		await parks(
			customPorts([], ["/repo/.worktrees/t1"]),
			"custom script lint failed: working directory /repo/.worktrees/t1 does not exist",
		);
	});

	it("parks unconfigured settings", async () => {
		const setup = customPorts([], [], {
			settings: () => {
				throw new Error("settings of project ABC are not set");
			},
		});

		await parks(
			setup,
			"custom script lint failed: settings of project ABC are not set",
		);
	});

	it("parks a repository-lookup error", async () => {
		const setup = customPorts([], [], {
			projects: {
				locate: async () => {
					throw new Error("task t1 not found");
				},
			},
		});
		const result = await characterize(customEffect(setup.ports, LINT), {
			taskId: setup.taskId,
		});

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(setup.ports.comment).toHaveBeenCalledWith(
			setup.taskId,
			"Gaffer: custom script lint failed: task t1 not found",
		);
	});
});
