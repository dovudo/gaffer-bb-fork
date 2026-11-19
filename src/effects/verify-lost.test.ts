import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { verifyEffect } from "./verify.js";

const data = { taskId: "t1", worktreePath: "/wt/OC-4" };
const check = (output: string) => ({
	run: vi.fn(async () => ({ ok: false, code: null, stdout: "", output })),
});
const LOST = "machine host_trbpquuuwa: Host is not connected";

const run = async (
	git: ReturnType<typeof fakeGit>,
	attempts = 0,
	maxAttempts = 3,
) => {
	const ports = fakePorts({
		git,
		settings: () => ({ ...fakeSettings, maxAttempts }),
	});
	const effect = verifyEffect(ports, {
		pass: StageName.Review,
		retry: StageName.Building,
	});
	const result = await effect.run(fakeContext({ ...data, attempts }));

	return { result, next: result.data?.({ taskId: "t1", attempts }), ports };
};

describe("verify on a lost connection", () => {
	it("parks a check that never reached the machine as an outage, without counting the attempt", async () => {
		const { result, next, ports } = await run(fakeGit(check(LOST)), 2);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(next?.reason).toBe(`verify did not run: tests: ${LOST}`);
		expect(next?.attempts).toBe(2);
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			`Gaffer: verify did not run: tests: ${LOST} (not counted as an attempt)`,
		);
	});

	it("does not send the builder another round for it", async () => {
		const { result } = await run(
			fakeGit(check("machine host_x: Timed out waiting for command result")),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
	});

	it("parks a git step that lost the machine the same way", async () => {
		const git = fakeGit({
			isDirty: vi.fn(async () => {
				throw new Error(`git status --porcelain: ${LOST}`);
			}),
		});
		const { result, next } = await run(git, 1);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(next?.reason).toBe(
			`verify did not run: git status --porcelain: ${LOST}`,
		);
		expect(next?.attempts).toBe(1);
	});

	it("still counts a real failure whose output mentions a lost machine", async () => {
		const output = `FAIL needs-you-ask.test.ts\nexpected "${LOST}"\n1 failed`;
		const { result, next } = await run(
			fakeGit({
				run: vi.fn(async () => ({ ok: false, code: 1, stdout: "", output })),
			}),
		);

		expect(result.goto).toBe(StageName.Building);
		expect(next?.attempts).toBe(1);
		expect(next?.reason).toMatch(/^verify failed: tests:/);
	});

	it("parks a real failure after the last attempt as before", async () => {
		const { next } = await run(
			fakeGit({
				run: vi.fn(async () => ({
					ok: false,
					code: 1,
					stdout: "",
					output: "1 failed",
				})),
			}),
			2,
		);

		expect(next?.reason).toBe(
			"verify failed after 3 attempts: tests: 1 failed",
		);
	});
});
