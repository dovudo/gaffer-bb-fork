import { describe, expect, it } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { customPorts, LINT } from "../../test/fakes/custom-ports.js";
import { customEffect } from "./custom.js";

describe("custom cancel", () => {
	it("lets an abort of the run propagate, with no note", async () => {
		const setup = customPorts([], [], {
			scripts: {
				run: async () => {
					throw new Error("canceled");
				},
				exists: async () => true,
			},
		});
		const effect = customEffect(setup.ports, LINT);

		await expect(
			effect.run(fakeContext({ taskId: setup.taskId, repoPath: "/repo" })),
		).rejects.toThrow("canceled");
		expect(setup.ports.comment).not.toHaveBeenCalled();
	});

	it("lets an aborted locate propagate, with no note", async () => {
		const controller = new AbortController();
		const setup = customPorts([], [], {
			projects: {
				locate: async () => {
					controller.abort();
					throw new Error("canceled");
				},
			},
		});
		const base = fakeContext({ taskId: setup.taskId });
		const run = {
			...base,
			step: <Result>(
				name: string,
				work: (signal: AbortSignal, key: string) => Promise<Result>,
			) =>
				name === "custom cwd"
					? work(controller.signal, name)
					: base.step(name, work),
		};

		await expect(customEffect(setup.ports, LINT).run(run)).rejects.toThrow(
			"canceled",
		);
		expect(setup.ports.comment).not.toHaveBeenCalled();
	});
});
