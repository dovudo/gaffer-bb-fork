import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { approveEffect } from "./approve.js";
import type { Ports } from "./ports.js";

// Today's routes.
const approve = (ports: Ports) =>
	approveEffect(ports, {
		merge: StageName.Merging,
		reverify: StageName.Verifying,
	});

const review = {
	reviewedSha: "abc1234567",
	commits: [],
	diffStat: "",
	verify: [],
};
const data = { taskId: "t1", repoPath: "/repo", branch: "b", review };

describe("approve", () => {
	it("merges when the branch head is the reviewed sha", async () => {
		expect((await approve(fakePorts()).run(fakeContext(data))).goto).toBe(
			StageName.Merging,
		);
	});

	it("verifies again, with a note, when the branch moved", async () => {
		const ports = fakePorts({
			git: fakeGit({ headOf: vi.fn(async () => "other") }),
		});

		expect((await approve(ports).run(fakeContext(data))).goto).toBe(
			StageName.Verifying,
		);
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("branch changed"),
		);
	});

	it("verifies again when there is no review", async () => {
		const result = await approve(fakePorts()).run(
			fakeContext({ ...data, review: null }),
		);

		expect(result.goto).toBe(StageName.Verifying);
	});

	it("parks the task without a repo or branch", async () => {
		const result = await approve(fakePorts()).run(
			fakeContext({ taskId: "t1" }),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
	});
});

describe("approve params", () => {
	it("goes to the given merge and reverify stages", async () => {
		const effect = approveEffect(fakePorts(), {
			merge: "ship",
			reverify: "recheck",
		});

		expect((await effect.run(fakeContext(data))).goto).toBe("ship");
		expect(
			(await effect.run(fakeContext({ ...data, review: null }))).goto,
		).toBe("recheck");
	});
});
