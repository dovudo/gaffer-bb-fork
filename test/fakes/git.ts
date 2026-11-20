import { vi } from "vitest";
import type { Git } from "../../src/git/index.js";

export const FAKE_SHA = "abc1234567";

// What `git` prints for the questions the planner's clone is verified with: at the fake sha, hooks off.
const answerOf = (args: string[]) => {
	const text = args.join(" ");

	if (text.includes("rev-parse HEAD")) {
		return `${FAKE_SHA}\n`;
	}

	return text.includes("config --get core.hooksPath") ? "/hooks\n" : "";
};

// A Git that succeeds with plausible values; tests override single functions.
export const fakeGit = (overrides: Partial<Git> = {}): Git => ({
	exec: vi.fn(async (_file: string, args: string[]) => ({
		ok: true,
		code: 0,
		stdout: answerOf(args),
		output: "",
	})),
	run: vi.fn(async () => ({ ok: true, code: 0, stdout: "", output: "" })),
	ensureWorktree: vi.fn(async () => ({ reused: false })),
	removeWorktree: vi.fn(async () => true),
	addDetachedWorktree: vi.fn(async () => {}),
	revParse: vi.fn(async () => FAKE_SHA),
	headOf: vi.fn(async () => FAKE_SHA),
	isDirty: vi.fn(async () => false),
	commitAll: vi.fn(async () => {}),
	aheadCount: vi.fn(async () => 1),
	commitLines: vi.fn(async () => ["abc1234 work"]),
	diffStat: vi.fn(async () => "a | 1 +"),
	numstat: vi.fn(async () => []),
	rebaseOnto: vi.fn(async () => ({ ok: true as const })),
	fastForward: vi.fn(async () => ({ ok: true, output: "" })),
	revertRange: vi.fn(async () => ({ ok: true as const })),
	isClean: vi.fn(async () => true),
	branchOf: vi.fn(async () => "main"),
	checkedOutAt: vi.fn(async () => null),
	advanceBranch: vi.fn(async () => ({ ok: true, output: "" })),
	createBranch: vi.fn(async () => true),
	...overrides,
});
