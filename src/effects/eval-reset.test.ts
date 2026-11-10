import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { type BoardData, StageName } from "../flow/index.js";
import { checkPrEffect } from "./check-pr.js";
import { claimEffect } from "./claim.js";
import { mergeEffect } from "./merge.js";
import { rebuildEffect } from "./rebuild.js";
import { retryEffect } from "./retry.js";
import { reworkEffect } from "./rework.js";
import { gotoEffect, stopThenEffect } from "./simple.js";
import { workdirEffect } from "./workdir.js";

const looped: BoardData = {
	taskId: "t1",
	worktreePath: "/work/abc-1",
	branch: "abc-1",
	evalRound: 3,
	evalNext: "do c2",
	evalProgress: [0, 1, 1],
	evalStalled: 1,
	evalMajorDrift: 1,
	evalPivoted: true,
	evalCut: true,
	waitUntil: "2026-03-10T15:00:00Z",
	waitFor: "the file holds ok",
	waitCount: 4,
	reason: "something",
};

const loopKeys = Object.keys(looped).filter(
	(key) => key.startsWith("eval") || key.startsWith("wait"),
);

const cleared = (data: BoardData | undefined) =>
	loopKeys.filter((key) => data && key in data);

describe("the loop's counters start over", () => {
	it("when the task reaches done by hand", async () => {
		const setup = fakeAgentPorts();
		const result = await gotoEffect(setup.ports, { stage: StageName.Done }).run(
			fakeContext(looped),
		);

		expect(result.goto).toBe(StageName.Done);
		expect(cleared(result.data?.(looped))).toEqual([]);
		expect(result.data?.(looped).worktreePath).toBe("/work/abc-1");
	});

	it("when the task is returned to the backlog", async () => {
		const setup = fakeAgentPorts();
		const result = await stopThenEffect(setup.ports, {
			stage: StageName.Backlog,
		}).run(fakeContext(looped));

		expect(cleared(result.data?.(looped))).toEqual([]);
	});

	it("not when it is only stopped to todo or canceled", async () => {
		const setup = fakeAgentPorts();
		const result = await stopThenEffect(setup.ports, {
			stage: StageName.Todo,
		}).run(fakeContext(looped));

		// Only the person's stop is remembered, so the queue does not start it again (ADR 0059).
		expect(result.data?.(looped)).toEqual({ ...looped, held: true });
	});

	it("when a person restarts it: claim, workdir, retry, rebuild, request changes", async () => {
		const setup = fakeAgentPorts();
		const runs = {
			retry: await retryEffect(setup.ports, { stage: "claiming" }).run(
				fakeContext(looped),
			),
			rebuild: await rebuildEffect(setup.ports, { stage: "building" }).run(
				fakeContext(looped),
			),
			rework: await reworkEffect(setup.ports, { stage: "building" }).run(
				fakeContext(looped),
			),
			workdir: await workdirEffect(setup.ports, { next: "working" }).run(
				fakeContext({ ...looped, taskId: setup.task.id }),
			),
		};

		for (const [name, result] of Object.entries(runs)) {
			expect(cleared(result.data?.(looped)), name).toEqual([]);
		}
	});

	it("claim clears them too", async () => {
		const setup = fakeAgentPorts();
		const result = await claimEffect(setup.ports, { next: "building" }).run(
			fakeContext({ ...looped, taskId: setup.task.id }),
		);

		expect(result.goto).toBe("building");
		expect(cleared(result.data?.(looped))).toEqual([]);
	});

	it("when a pull request is merged or a local merge lands", async () => {
		const ok = (stdout: string) => ({
			ok: true,
			code: 0,
			stdout,
			output: stdout,
		});
		const merged = JSON.stringify({
			url: "https://github.com/a/b/pull/4",
			number: 4,
			state: "MERGED",
			mergeCommit: { oid: "abcdef1234" },
			baseRefName: "main",
		});
		const ports = fakePorts({
			git: fakeGit({ exec: vi.fn(async () => ok(merged)) as never }),
		});
		const viaPr = await checkPrEffect(ports, { done: "done" }).run(
			fakeContext({ ...looped, repoPath: "/repo", prNumber: 4 }),
		);

		expect(viaPr.goto).toBe("done");
		expect(cleared(viaPr.data?.(looped))).toEqual([]);

		const viaMerge = await mergeEffect(ports, {
			done: "done",
			reverify: "verifying",
		}).run(fakeContext({ ...looped, repoPath: "/repo" }));

		expect(viaMerge.goto).toBe("done");
		expect(cleared(viaMerge.data?.(looped))).toEqual([]);
	});
});

describe("a task that never ran the loop is left exactly as it was", () => {
	it("goto done and stopThen backlog add no data change", async () => {
		const setup = fakeAgentPorts();
		const plain: BoardData = { taskId: "t1", branch: "abc-1" };

		for (const stage of [StageName.Done, StageName.Backlog]) {
			const goto = await gotoEffect(setup.ports, { stage }).run(
				fakeContext(plain),
			);
			const stop = await stopThenEffect(setup.ports, { stage }).run(
				fakeContext(plain),
			);

			expect(goto.data).toBeUndefined();
			// No loop data to reset; only the person's stop is remembered (ADR 0059).
			expect(stop.data?.(plain)).toEqual({ ...plain, held: true });
		}
	});
});
