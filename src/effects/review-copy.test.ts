import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { StageName } from "../flow/index.js";
import { retryEffect } from "./retry.js";
import { stopThenEffect } from "./simple.js";

// A review that is cut short (stop, cancel, retry) must not leave the reviewer's checkout next to the worktree.
const data = (taskId: string) => ({
	taskId,
	worktreePath: "/work/abc-1",
	branch: "abc-1",
});

describe("the reviewer's checkout is removed when a review is cut short", () => {
	it("on stop and cancel (stopThen)", async () => {
		const setup = fakeAgentPorts();
		const effect = stopThenEffect(setup.ports, { stage: StageName.Canceled });

		await effect.run(fakeContext(data(setup.task.id)));

		expect(setup.git.removeWorktree).toHaveBeenCalledWith(
			"/repo",
			"/work/abc-1.ai-review",
			expect.anything(),
		);
	});

	it("on retry, before the worktree itself", async () => {
		const setup = fakeAgentPorts();
		const effect = retryEffect(setup.ports, { stage: StageName.Claiming });

		await effect.run(fakeContext(data(setup.task.id)));

		const paths = vi
			.mocked(setup.git.removeWorktree)
			.mock.calls.map((call) => call[1]);

		expect(paths).toEqual(["/work/abc-1.ai-review", "/work/abc-1"]);
	});

	it("a failing removal never blocks the stop", async () => {
		const setup = fakeAgentPorts();
		vi.mocked(setup.git.removeWorktree).mockRejectedValue(
			new Error("machine unreachable"),
		);
		const effect = stopThenEffect(setup.ports, { stage: StageName.Canceled });

		const result = await effect.run(fakeContext(data(setup.task.id)));

		expect(result.goto).toBe(StageName.Canceled);
	});
});
